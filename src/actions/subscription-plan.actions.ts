"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseActionInput, withActionErrors } from "@/lib/actions/errors";
import {
  db,
  subscriptionPlanComponents,
  subscriptionPlanDayMenus,
  subscriptionPlans,
} from "@/lib/db";
import { featurePolicies } from "@/lib/features/tenant-features";
import { assertTenantFeatureAccess } from "@/lib/features/tenant-feature-access";
import { assertTenantSubscriptionPlan } from "@/lib/subscriptions/subscription-plan-data";

const idSchema = z.string().uuid();
const sortOrderSchema = z.coerce.number().int().min(0).max(9999);

const nullableMoneySchema = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.coerce.number().min(0).max(99999999).nullable(),
);

const nullableQuantitySchema = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.coerce.number().positive("Quantity must be greater than zero.").max(99999).nullable(),
);

const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

const subscriptionPlanInputSchema = z.object({
  baseCycleAmount: nullableMoneySchema,
  description: optionalTextSchema(700),
  isActive: z.boolean(),
  name: z.string().trim().min(1, "Plan name is required.").max(120),
  sortOrder: sortOrderSchema,
});

const subscriptionPlanComponentInputSchema = z.object({
  name: z.string().trim().min(1, "Component name is required.").max(120),
  notes: optionalTextSchema(400),
  planId: idSchema,
  quantity: nullableQuantitySchema,
  sortOrder: sortOrderSchema,
  unit: optionalTextSchema(40),
});

const subscriptionPlanDayMenuInputSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  isPublished: z.boolean(),
  menuText: z.string().trim().min(1, "Menu details are required.").max(1500),
  planId: idSchema,
  serviceLabel: optionalTextSchema(80),
  sortOrder: sortOrderSchema,
  title: optionalTextSchema(120),
});

export type SubscriptionPlanInput = z.input<typeof subscriptionPlanInputSchema>;
export type SubscriptionPlanComponentInput = z.input<typeof subscriptionPlanComponentInputSchema>;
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
}

function toMoneyValue(value: number | null) {
  return value === null ? null : value.toFixed(2);
}

function toQuantityValue(value: number | null) {
  return value === null ? null : value.toFixed(3);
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
      baseCycleAmount: toMoneyValue(data.baseCycleAmount),
      description: data.description,
      isActive: data.isActive,
      name: data.name,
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
      baseCycleAmount: toMoneyValue(data.baseCycleAmount),
      description: data.description,
      isActive: data.isActive,
      name: data.name,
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

export const createSubscriptionPlanComponent = withActionErrors(async function createSubscriptionPlanComponent(
  input: SubscriptionPlanComponentInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const data = parseActionInput(subscriptionPlanComponentInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);

  const [component] = await db
    .insert(subscriptionPlanComponents)
    .values({
      tenantId,
      name: data.name,
      notes: data.notes,
      planId: data.planId,
      quantity: toQuantityValue(data.quantity),
      sortOrder: data.sortOrder,
      unit: data.unit,
    })
    .returning({ id: subscriptionPlanComponents.id });

  revalidateSubscriptionPlanPaths();
  return { id: component.id };
});

export const updateSubscriptionPlanComponent = withActionErrors(async function updateSubscriptionPlanComponent(
  id: string,
  input: SubscriptionPlanComponentInput,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const componentId = parseActionInput(idSchema, id);
  const data = parseActionInput(subscriptionPlanComponentInputSchema, input);

  await assertTenantSubscriptionPlan(tenantId, data.planId);

  const [component] = await db
    .update(subscriptionPlanComponents)
    .set({
      name: data.name,
      notes: data.notes,
      planId: data.planId,
      quantity: toQuantityValue(data.quantity),
      sortOrder: data.sortOrder,
      unit: data.unit,
    })
    .where(
      and(
        eq(subscriptionPlanComponents.tenantId, tenantId),
        eq(subscriptionPlanComponents.id, componentId),
      ),
    )
    .returning({ id: subscriptionPlanComponents.id });

  if (!component) {
    throw new Error("Plan component was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: component.id };
});

export const deleteSubscriptionPlanComponent = withActionErrors(async function deleteSubscriptionPlanComponent(
  id: string,
) {
  const tenantId = await getSubscriptionPlanTenantId();
  const componentId = parseActionInput(idSchema, id);

  const [component] = await db
    .delete(subscriptionPlanComponents)
    .where(
      and(
        eq(subscriptionPlanComponents.tenantId, tenantId),
        eq(subscriptionPlanComponents.id, componentId),
      ),
    )
    .returning({ id: subscriptionPlanComponents.id });

  if (!component) {
    throw new Error("Plan component was not found for this tenant.");
  }

  revalidateSubscriptionPlanPaths();
  return { id: component.id };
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
