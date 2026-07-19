"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { parseActionInput, withActionErrors } from "@/lib/actions/errors";
import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { db, fulfillmentSlots } from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const slotPath = "/organisation/slots";
const idSchema = z.string().uuid();
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid time.");

const slotInputSchema = z
  .object({
    endTime: timeSchema,
    isActive: z.boolean(),
    name: z.string().trim().min(1, "Slot name is required.").max(80),
    sortOrder: z.coerce.number().int().min(0).max(9999),
    startTime: timeSchema,
  })
  .refine((slot) => slot.startTime < slot.endTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

export type FulfillmentSlotInput = z.input<typeof slotInputSchema>;

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage fulfillment slots.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return getCurrentTenantId(user);
}

function revalidateSlots() {
  revalidatePath(slotPath);
  revalidatePath("/orders");
  revalidatePath("/subscriptions");
  revalidatePath("/prep-board");
}

export const createFulfillmentSlot = withActionErrors(async function createFulfillmentSlot(input: FulfillmentSlotInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = parseActionInput(slotInputSchema, input);
  const [slot] = await db
    .insert(fulfillmentSlots)
    .values({ ...data, tenantId })
    .returning({ id: fulfillmentSlots.id });

  revalidateSlots();
  return slot;
});

export const updateFulfillmentSlot = withActionErrors(async function updateFulfillmentSlot(
  id: string,
  input: FulfillmentSlotInput,
) {
  const tenantId = await getAuthenticatedTenantId();
  const slotId = parseActionInput(idSchema, id);
  const data = parseActionInput(slotInputSchema, input);
  const [slot] = await db
    .update(fulfillmentSlots)
    .set({ ...data, updatedAt: new Date() })
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.id, slotId)))
    .returning({ id: fulfillmentSlots.id });

  if (!slot) {
    throw new Error("Fulfillment slot was not found for this tenant.");
  }

  revalidateSlots();
  return slot;
});

export const setFulfillmentSlotActive = withActionErrors(async function setFulfillmentSlotActive(id: string, isActive: boolean) {
  const tenantId = await getAuthenticatedTenantId();
  const slotId = parseActionInput(idSchema, id);
  const [slot] = await db
    .update(fulfillmentSlots)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.id, slotId)))
    .returning({ id: fulfillmentSlots.id });

  if (!slot) {
    throw new Error("Fulfillment slot was not found for this tenant.");
  }

  revalidateSlots();
  return slot;
});
