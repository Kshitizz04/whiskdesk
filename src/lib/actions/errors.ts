import "server-only";

import { z } from "zod";

type ActionErrorOptions = {
  fallbackMessage?: string;
};

type AsyncAction<Args extends unknown[], Result> = (...args: Args) => Promise<Result>;

const constraintMessages: Record<string, string> = {
  customers_tenant_phone_normalized_idx: "A customer with this phone number already exists.",
  menu_item_variants_item_name_idx: "Variant names must be unique for an item.",
  menu_item_variants_one_default_idx: "A menu item can only have one default variant.",
  menu_categories_tenant_name_idx: "A category with this name already exists.",
  menu_item_custom_fields_tenant_key_idx: "A custom field with this key already exists.",
  subscription_plans_tenant_name_idx: "A subscription plan with this name already exists.",
  tenants_email_unique: "A workspace with this email already exists.",
  tenants_phone_unique: "A workspace with this phone number already exists.",
};

export function parseActionInput<T>(schema: z.ZodType<T>, input: unknown) {
  const parsed = schema.safeParse(input);

  if (!parsed.success) {
    throw new Error(firstZodIssueMessage(parsed.error));
  }

  return parsed.data;
}

export function withActionErrors<Args extends unknown[], Result>(
  action: AsyncAction<Args, Result>,
  options: ActionErrorOptions = {},
): AsyncAction<Args, Result> {
  return async (...args) => {
    try {
      return await action(...args);
    } catch (error) {
      throw new Error(actionErrorMessage(error, options.fallbackMessage));
    }
  };
}

export function actionErrorMessage(error: unknown, fallbackMessage = "Something went wrong. Try again.") {
  if (error instanceof z.ZodError) {
    return firstZodIssueMessage(error);
  }

  const text = errorText(error);
  const parsedIssueMessage = issueMessageFromSerializedError(text);

  if (parsedIssueMessage) {
    return parsedIssueMessage;
  }

  for (const [constraint, message] of Object.entries(constraintMessages)) {
    if (text.includes(constraint)) {
      return message;
    }
  }

  if (text) {
    return text;
  }

  return fallbackMessage;
}

function firstZodIssueMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the details and try again.";
}

function issueMessageFromSerializedError(text: string) {
  if (!text.startsWith("[")) {
    return null;
  }

  try {
    const value = JSON.parse(text) as unknown;

    if (!Array.isArray(value)) {
      return null;
    }

    const issue = value.find(
      (item): item is { message: string } =>
        typeof item === "object" &&
        item !== null &&
        "message" in item &&
        typeof item.message === "string",
    );

    return issue?.message ?? null;
  } catch {
    return null;
  }
}

function errorText(error: unknown) {
  const messages: string[] = [];

  if (error instanceof Error) {
    messages.push(error.message);

    const cause = (error as Error & { cause?: unknown }).cause;

    if (cause instanceof Error) {
      messages.push(cause.message);
    }
  }

  if (typeof error === "string") {
    messages.push(error);
  }

  return messages.join(" ");
}
