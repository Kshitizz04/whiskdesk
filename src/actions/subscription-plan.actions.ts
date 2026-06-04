"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseActionInput, withActionErrors } from "@/lib/actions/errors";
import {
  db,
  subscriptionPlanDayMenus,
  subscriptionPlanVariants,
  subscriptionPlans,
} from "@/lib/db";
import { featurePolicies } from "@/lib/features/tenant-features";
import { assertTenantFeatureAccess } from "@/lib/features/tenant-feature-access";
import {
  assertTenantSubscriptionPlan,
  assertTenantSubscriptionPlanVariant,
} from "@/lib/subscriptions/subscription-plan-data";

const idSchema = z.string().uuid();
const sortOrderSchema = z.coerce.number().int().min(0).max(9999);

const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

const optionChoiceInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1, "Choice label is required.").max(120),
});

const optionGroupInputSchema = z.object({
  id: z.string().trim().min(1).max(80),
  name: z.string().trim().min(1, "Option group name is required.").max(120),
  required: z.boolean().default(false),
  minSelections: z.coerce.number().int().min(0).max(20).optional().nullable(),
  maxSelections: z.coerce.number().int().min(1).max(20).optional().nullable(),
  choices: z.array(optionChoiceInputSchema).min(1, "Add at least one choice."),
});

const subscriptionPlanInputSchema = z.object({
  description: optionalTextSchema(700),
  isActive: z.boolean(),
  name: z.string().trim().min(1, "Plan name is required.").max(120),
  optionGroups: z.array(optionGroupInputSchema).default([]),
  sortOrder: sortOrderSchema,
});

const subscriptionPlanVariantInputSchema = z.object({
  amount: z.coerce.number().min(0).max(99999999),
  isDefault: z.boolean(),
  name: z.string().trim().min(1, "Variant name is required.").max(120),
  notes: optionalTextSchema(400),
  planId: idSchema,
  sortOrder: sortOrderSchema,
});

const subscriptionPlanDayMenuInputSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  isPublished: z.boolean(),
  menuText: z.string().trim().min(1, "Menu details are required.").max(1500),
  planId: idSchema,
  sortOrder: sortOrderSchema,
  title: optionalTextSchema(120),
});

export type SubscriptionPlanInput = z.input<typeof subscriptionPlanInputSchema>;
export type SubscriptionPlanVariantInput = z.input<typeof subscriptionPlanVariantInputSchema>;
export type SubscriptionPlanDayMenuInput = z.input<typeof subscriptionPlanDayMenuInputSchema>;

async function getSubscriptionPlanTenantId() {
  return assertTenantFeatureAccess(
    featurePolicies.subscriptionPlans,
    "Subscription plans are disabled for this workspace.",
  );
}

function revalidateSubscriptionPlanPaths() {
  revalidatePath("/organisation");
  revalidatePath("/organisation/subscriptions");
  revalidatePath("/subscriptions");
  revalidatePath("/subscriptions/new");
  revalidatePath("/prep-board");
}

function toMoneyValue(value: number) {
  return value.toFixed(2);
}

function normalizeOptionGroups(groups: z.output<typeof optionGroupInputSchema>[]) {
  return groups.map((group) => ({
    ...group,
    minSelections: group.minSelections ?? (group.required ? 1 : 0),
    maxSelections: group.maxSelections ?? 1,
  }));
}

export const createSubscriptionPlan = withActionErrors(async function createSubscriptionPlan(
  input: SubscriptionPlanInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const data = parseActionInput(subscriptionPlanInputSchema, input);

  const [plan] = await db
    .insert(subscriptionPlans)
    .values({
      tenantId,
      description: data.description,
      isActive: data.isActive,
      name: data.name,
      optionGroups: normalizeOptionGroups(data.optionGroups),
      sortOrder: data.sortOrder,
    })
    .returning({ id: subscriptionPlans.id });

  revalidateSubscriptionPlanPaths();
  return { id: plan.id };
});

export const updateSubscriptionPlan = withActionErrors(async function updateSubscriptionPlan(
  id: string,
  input: SubscriptionPlanInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const planId = parseActionInput(idSchema, id);
  const data = parseActionInput(subscriptionPlanInputSchema, input);

  const [plan] = await db
    .update(subscriptionPlans)
    .set({
      description: data.description,
      isActive: data.isActive,
      name: data.name,
      optionGroups: normalizeOptionGroups(data.optionGroups),
      sortOrder: data.sortOrder,
      updatedAt: new Date(),
    })
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.id, planId)))
    .returning({ id: subscriptionPlans.id });

  if (!plan) {
    throw new Error("Subscription plan was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: plan.id };
});

export const setSubscriptionPlanActive = withActionErrors(async function setSubscriptionPlanActive(
  id: string,
  isActive: boolean,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const planId = parseActionInput(idSchema, id);

  const [plan] = await db
    .update(subscriptionPlans)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.id, planId)))
    .returning({ id: subscriptionPlans.id });

  if (!plan) {
    throw new Error("Subscription plan was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: plan.id };
});

export const deleteSubscriptionPlan = withActionErrors(async function deleteSubscriptionPlan(
  id: string,
  confirmation: string,
) {
  if (confirmation !== "CONFIRM") {
    throw new Error("Type CONFIRM to delete this plan.");
  }

  const tenantId = await getSubscriptionPlanTenantId();
  const planId = parseActionInput(idSchema, id);

  const [plan] = await db
    .delete(subscriptionPlans)
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.id, planId)))
    .returning({ id: subscriptionPlans.id });

  if (!plan) {
    throw new Error("Subscription plan was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: plan.id };
});

export const createSubscriptionPlanVariant = withActionErrors(async function createSubscriptionPlanVariant(
  input: SubscriptionPlanVariantInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const data = parseActionInput(subscriptionPlanVariantInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);

  const [variant] = await db.transaction(async (tx) => {
    if (data.isDefault) {
      await tx
        .update(subscriptionPlanVariants)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(and(eq(subscriptionPlanVariants.tenantId, tenantId), eq(subscriptionPlanVariants.planId, data.planId)));
    }

    return tx
      .insert(subscriptionPlanVariants)
      .values({
        tenantId,
        amount: toMoneyValue(data.amount),
        isDefault: data.isDefault,
        name: data.name,
        notes: data.notes,
        planId: data.planId,
        sortOrder: data.sortOrder,
      })
      .returning({ id: subscriptionPlanVariants.id });
  });

  revalidateSubscriptionPlanPaths();
  return { id: variant.id };
});

export const updateSubscriptionPlanVariant = withActionErrors(async function updateSubscriptionPlanVariant(
  id: string,
  input: SubscriptionPlanVariantInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const variantId = parseActionInput(idSchema, id);
  const data = parseActionInput(subscriptionPlanVariantInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);
  await assertTenantSubscriptionPlanVariant(tenantId, data.planId, variantId);

  const [variant] = await db.transaction(async (tx) => {
    if (data.isDefault) {
      await tx
        .update(subscriptionPlanVariants)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(and(eq(subscriptionPlanVariants.tenantId, tenantId), eq(subscriptionPlanVariants.planId, data.planId)));
    }

    return tx
      .update(subscriptionPlanVariants)
      .set({
        amount: toMoneyValue(data.amount),
        isDefault: data.isDefault,
        name: data.name,
        notes: data.notes,
        planId: data.planId,
        sortOrder: data.sortOrder,
        updatedAt: new Date(),
      })
      .where(and(eq(subscriptionPlanVariants.tenantId, tenantId), eq(subscriptionPlanVariants.id, variantId)))
      .returning({ id: subscriptionPlanVariants.id });
  });

  if (!variant) {
    throw new Error("Plan variant was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: variant.id };
});

export const deleteSubscriptionPlanVariant = withActionErrors(async function deleteSubscriptionPlanVariant(
  id: string,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const variantId = parseActionInput(idSchema, id);

  const [variant] = await db
    .delete(subscriptionPlanVariants)
    .where(
      and(
        eq(subscriptionPlanVariants.tenantId, tenantId),
        eq(subscriptionPlanVariants.id, variantId),
      ),
    )
    .returning({ id: subscriptionPlanVariants.id });

  if (!variant) {
    throw new Error("Plan variant was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: variant.id };
});

export const createSubscriptionPlanDayMenu = withActionErrors(async function createSubscriptionPlanDayMenu(
  input: SubscriptionPlanDayMenuInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const data = parseActionInput(subscriptionPlanDayMenuInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);

  const [dayMenu] = await db
    .insert(subscriptionPlanDayMenus)
    .values({ tenantId, ...data })
    .returning({ id: subscriptionPlanDayMenus.id });

  revalidateSubscriptionPlanPaths();
  return { id: dayMenu.id };
});

export const updateSubscriptionPlanDayMenu = withActionErrors(async function updateSubscriptionPlanDayMenu(
  id: string,
  input: SubscriptionPlanDayMenuInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const dayMenuId = parseActionInput(idSchema, id);
  const data = parseActionInput(subscriptionPlanDayMenuInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);

  const [dayMenu] = await db
    .update(subscriptionPlanDayMenus)
    .set({ ...data, updatedAt: new Date() })
    .where(
      and(
        eq(subscriptionPlanDayMenus.tenantId, tenantId),
        eq(subscriptionPlanDayMenus.id, dayMenuId),
      ),
    )
    .returning({ id: subscriptionPlanDayMenus.id });

  if (!dayMenu) {
    throw new Error("Plan day menu was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: dayMenu.id };
});

export const deleteSubscriptionPlanDayMenu = withActionErrors(async function deleteSubscriptionPlanDayMenu(
  id: string,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const dayMenuId = parseActionInput(idSchema, id);

  const [dayMenu] = await db
    .delete(subscriptionPlanDayMenus)
    .where(
      and(
        eq(subscriptionPlanDayMenus.tenantId, tenantId),
        eq(subscriptionPlanDayMenus.id, dayMenuId),
      ),
    )
    .returning({ id: subscriptionPlanDayMenus.id });

  if (!dayMenu) {
    throw new Error("Plan day menu was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: dayMenu.id };
});
