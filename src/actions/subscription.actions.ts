"use server";

import { and, count, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  fulfillmentSlots,
  menuCategories,
  menuItems,
  menuItemVariants,
  paymentAllocations,
  payments,
  subscriptionCharges,
  subscriptionPlanVariants,
  subscriptionPlans,
  subscriptions,
  subscriptionServiceItems,
  subscriptionServices,
  type SubscriptionAddressSnapshot,
  type SubscriptionPlanOptionGroup,
  type SubscriptionSelectedOptionSnapshot,
} from "@/lib/db";
import {
  buildBillingEstimate,
  compareDateString,
  isValidFixedEndDate,
  isValidFixedStartDate,
  moneyString,
} from "@/lib/subscriptions/billing";
import { nextSubscriptionNumber } from "@/lib/document-numbers";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();
const subscriptionStatusSchema = z.enum(["active", "paused", "ended", "cancelled"]);
const billingCycleSchema = z.enum(["weekly", "monthly"]);
const priceModeSchema = z.enum(["fixed_cycle_price", "per_served_service"]);
const frequencySchema = z.enum(["daily", "weekly", "monthly", "custom_days"]);
const fulfillmentModeSchema = z.enum(["delivery", "pickup", "dine_in"]);
const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format.");
const optionalTimeSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value ? timeSchema.parse(value) : null));

const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

const optionalMoneySchema = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? null : value),
  z.coerce.number().min(0).max(99999999).nullable(),
);

const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.");

const addressInputSchema = z.object({
  label: z.string().trim().min(1, "Address label is required.").max(60).default("Home"),
  recipientName: optionalTextSchema(120),
  phone: optionalTextSchema(30),
  line1: z.string().trim().min(1, "Address line 1 is required.").max(200),
  line2: optionalTextSchema(200),
  landmark: optionalTextSchema(160),
  city: optionalTextSchema(100),
  state: optionalTextSchema(100),
  pincode: optionalTextSchema(20),
  deliveryInstructions: optionalTextSchema(500),
  isDefault: z.boolean().default(false),
});

const customerInputSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("existing"),
    customerId: idSchema,
    addressId: idSchema.optional().nullable(),
    newAddress: addressInputSchema.optional().nullable(),
  }),
  z.object({
    mode: z.literal("new"),
    name: z.string().trim().min(1, "Customer name is required.").max(120),
    phone: z.string().trim().min(7, "Customer phone is required.").max(30),
    address: addressInputSchema.optional().nullable(),
  }),
]);

const serviceBaseSchema = z.object({
  serviceDescription: optionalTextSchema(500),
  frequency: frequencySchema,
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional().nullable(),
  fulfillmentMode: fulfillmentModeSchema,
  slotId: idSchema.optional().nullable(),
  requestedTime: optionalTimeSchema,
  addressId: idSchema.optional().nullable(),
  newAddress: addressInputSchema.optional().nullable(),
});

const productServiceItemInputSchema = z.object({
  categoryId: idSchema,
  menuItemId: idSchema,
  variantId: idSchema,
  quantity: z.coerce.number().int("Quantity must be a whole number.").positive("Quantity must be greater than zero.").max(99999),
  customerNote: optionalTextSchema(300),
  kitchenNote: optionalTextSchema(300),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
});

const selectedPlanOptionInputSchema = z.object({
  groupId: z.string().trim().min(1).max(80),
  choiceId: z.string().trim().min(1).max(80),
});

const serviceInputSchema = z.discriminatedUnion("sourceType", [
  serviceBaseSchema.extend({
    sourceType: z.literal("plan"),
    planId: idSchema,
    planVariantId: idSchema,
    selectedOptions: z.array(selectedPlanOptionInputSchema).default([]),
  }),
  serviceBaseSchema.extend({
    sourceType: z.literal("product"),
    items: z.array(productServiceItemInputSchema).min(1, "Add at least one recurring product item."),
  }),
]);

const createSubscriptionInputSchema = z.object({
  customer: customerInputSchema,
  status: subscriptionStatusSchema.default("active"),
  service: serviceInputSchema,
  startDate: dateSchema,
  endDate: dateSchema,
  billingCycle: billingCycleSchema.default("monthly"),
  priceMode: priceModeSchema.default("fixed_cycle_price"),
  overriddenBaseAmount: optionalMoneySchema.default(null),
  discountAmount: z.coerce.number().min(0).max(99999999).default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  notes: optionalTextSchema(1000),
});

export type CreateSubscriptionInput = z.input<typeof createSubscriptionInputSchema>;

const updateSubscriptionInputSchema = createSubscriptionInputSchema.omit({ customer: true }).extend({
  id: idSchema,
});

export type UpdateSubscriptionInput = z.input<typeof updateSubscriptionInputSchema>;

type TenantCustomer = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
};

type TenantAddress = {
  id: string;
  label: string;
  recipientName: string | null;
  phone: string | null;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  deliveryInstructions: string | null;
};

type TenantPlan = {
  id: string;
  name: string;
  description: string | null;
  optionGroups: SubscriptionPlanOptionGroup[];
};

type TenantPlanVariant = {
  id: string;
  planId: string;
  name: string;
  amount: string;
};

type TenantVariant = {
  variantId: string;
  variantName: string;
  price: string;
  pricingUnit: string;
  menuItemId: string;
  itemName: string;
  prepTimeMinutes: number | null;
  categoryId: string;
  categoryName: string;
};

type NormalizedProductService = {
  input: Extract<z.output<typeof serviceInputSchema>, { sourceType: "product" }>;
  serviceValue: number;
  items: (z.output<typeof productServiceItemInputSchema> & {
    variant: TenantVariant;
    gross: number;
  })[];
};

type NormalizedPlanService = {
  input: Extract<z.output<typeof serviceInputSchema>, { sourceType: "plan" }>;
  serviceValue: number;
  plan: TenantPlan;
  planVariant: TenantPlanVariant;
  selectedOptionsSnapshot: SubscriptionSelectedOptionSnapshot[];
};

type NormalizedService = NormalizedProductService | NormalizedPlanService;

async function getAuthenticatedTenant() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage subscriptions.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return { tenant, tenantId: getCurrentTenantId(user) };
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) {
    return digits;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

function toQuantityValue(value: number) {
  return value.toFixed(3);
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

  return messages.join(" ");
}

function isUniqueSubscriptionNumberError(error: unknown) {
  return errorText(error).includes("subscriptions_tenant_subscription_number_idx");
}

async function getExistingCustomer(tenantId: string, customerId: string): Promise<TenantCustomer> {
  const [customer] = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      phoneNormalized: customers.phoneNormalized,
    })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    throw new Error("Customer was not found for this tenant.");
  }

  return customer;
}

async function getExistingAddress(tenantId: string, customerId: string, addressId: string): Promise<TenantAddress> {
  const [address] = await db
    .select({
      id: customerAddresses.id,
      label: customerAddresses.label,
      recipientName: customerAddresses.recipientName,
      phone: customerAddresses.phone,
      line1: customerAddresses.line1,
      line2: customerAddresses.line2,
      landmark: customerAddresses.landmark,
      city: customerAddresses.city,
      state: customerAddresses.state,
      pincode: customerAddresses.pincode,
      deliveryInstructions: customerAddresses.deliveryInstructions,
    })
    .from(customerAddresses)
    .where(
      and(
        eq(customerAddresses.tenantId, tenantId),
        eq(customerAddresses.customerId, customerId),
        eq(customerAddresses.id, addressId),
      ),
    )
    .limit(1);

  if (!address) {
    throw new Error("Address was not found for this customer.");
  }

  return address;
}

async function getTenantSlots(tenantId: string, slotIds: string[]) {
  if (slotIds.length === 0) {
    return new Map<string, { id: string; name: string; startTime: string; endTime: string }>();
  }

  const rows = await db
    .select({
      id: fulfillmentSlots.id,
      name: fulfillmentSlots.name,
      startTime: fulfillmentSlots.startTime,
      endTime: fulfillmentSlots.endTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.isActive, true), inArray(fulfillmentSlots.id, slotIds)));

  return new Map(rows.map((row) => [row.id, row]));
}

async function getTenantPlans(tenantId: string, planIds: string[]) {
  if (planIds.length === 0) {
    return new Map<string, TenantPlan>();
  }

  const rows = await db
    .select({
      id: subscriptionPlans.id,
      name: subscriptionPlans.name,
      description: subscriptionPlans.description,
      optionGroups: subscriptionPlans.optionGroups,
    })
    .from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.isActive, true), inArray(subscriptionPlans.id, planIds)));

  return new Map(rows.map((row) => [row.id, { ...row, optionGroups: row.optionGroups ?? [] }]));
}

async function getTenantPlanVariants(tenantId: string, variantIds: string[]) {
  if (variantIds.length === 0) {
    return new Map<string, TenantPlanVariant>();
  }

  const rows = await db
    .select({
      id: subscriptionPlanVariants.id,
      planId: subscriptionPlanVariants.planId,
      name: subscriptionPlanVariants.name,
      amount: subscriptionPlanVariants.amount,
    })
    .from(subscriptionPlanVariants)
    .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionPlanVariants.planId))
    .where(
      and(
        eq(subscriptionPlanVariants.tenantId, tenantId),
        eq(subscriptionPlans.tenantId, tenantId),
        eq(subscriptionPlans.isActive, true),
        inArray(subscriptionPlanVariants.id, variantIds),
      ),
    );

  return new Map(rows.map((row) => [row.id, row]));
}

async function getTenantVariants(tenantId: string, variantIds: string[]) {
  if (variantIds.length === 0) {
    return new Map<string, TenantVariant>();
  }

  const rows = await db
    .select({
      variantId: menuItemVariants.id,
      variantName: menuItemVariants.name,
      price: menuItemVariants.price,
      pricingUnit: menuItemVariants.pricingUnit,
      menuItemId: menuItems.id,
      itemName: menuItems.name,
      prepTimeMinutes: menuItems.prepTimeMinutes,
      categoryId: menuCategories.id,
      categoryName: menuCategories.name,
    })
    .from(menuItemVariants)
    .innerJoin(menuItems, and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, menuItemVariants.menuItemId), eq(menuItems.isActive, true)))
    .innerJoin(menuCategories, and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, menuItems.categoryId), eq(menuCategories.isActive, true)))
    .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.isActive, true), inArray(menuItemVariants.id, variantIds)));

  return new Map(rows.map((row) => [row.variantId, row]));
}

function addressSnapshot(address: TenantAddress | null): SubscriptionAddressSnapshot | null {
  if (!address) {
    return null;
  }

  return {
    id: address.id,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    deliveryInstructions: address.deliveryInstructions,
  };
}

function selectedOptionsSnapshot(
  optionGroups: SubscriptionPlanOptionGroup[],
  selectedOptions: z.output<typeof selectedPlanOptionInputSchema>[],
) {
  const selectedByGroup = new Map<string, string[]>();

  for (const option of selectedOptions) {
    const choices = selectedByGroup.get(option.groupId) ?? [];
    choices.push(option.choiceId);
    selectedByGroup.set(option.groupId, choices);
  }

  const snapshots: SubscriptionSelectedOptionSnapshot[] = [];

  for (const group of optionGroups) {
    const selectedChoiceIds = selectedByGroup.get(group.id) ?? [];
    const minSelections = group.minSelections ?? (group.required ? 1 : 0);
    const maxSelections = group.maxSelections ?? 1;

    if (selectedChoiceIds.length < minSelections) {
      throw new Error(`Select at least ${minSelections} option(s) for ${group.name}.`);
    }

    if (selectedChoiceIds.length > maxSelections) {
      throw new Error(`Select at most ${maxSelections} option(s) for ${group.name}.`);
    }

    for (const choiceId of selectedChoiceIds) {
      const choice = group.choices.find((candidate) => candidate.id === choiceId);

      if (!choice) {
        throw new Error(`A selected option for ${group.name} is no longer available.`);
      }

      snapshots.push({
        groupId: group.id,
        groupName: group.name,
        choiceId: choice.id,
        choiceLabel: choice.label,
      });
    }
  }

  return snapshots;
}

function revalidateSubscriptionPaths(subscriptionId?: string) {
  revalidatePath("/subscriptions");
  revalidatePath("/subscriptions/new");
  revalidatePath("/prep-board");

  if (subscriptionId) {
    revalidatePath(`/subscriptions/${subscriptionId}`);
  }
}

async function successfulChargePaymentTotal(tenantId: string, chargeId: string) {
  const rows = await db
    .select({ amount: paymentAllocations.amount })
    .from(paymentAllocations)
    .innerJoin(
      payments,
      and(
        eq(payments.tenantId, tenantId),
        eq(payments.id, paymentAllocations.paymentId),
        eq(payments.status, "successful"),
      ),
    )
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.subscriptionChargeId, chargeId)));

  return rows.reduce((sum, row) => sum + Number(row.amount), 0);
}

function chargeStatusFor(currentStatus: string, amount: number, paidAmount: number) {
  if (currentStatus === "cancelled") {
    return "cancelled" as const;
  }

  if (amount <= 0 || paidAmount >= amount) {
    return "paid" as const;
  }

  if (paidAmount > 0) {
    return "partial" as const;
  }

  return "unpaid" as const;
}

async function recalculateChargeStatus(tenantId: string, chargeId: string) {
  const [charge] = await db
    .select({
      amount: subscriptionCharges.amount,
      status: subscriptionCharges.status,
    })
    .from(subscriptionCharges)
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, chargeId)))
    .limit(1);

  if (!charge) {
    return;
  }

  const paidAmount = await successfulChargePaymentTotal(tenantId, chargeId);

  await db
    .update(subscriptionCharges)
    .set({
      status: chargeStatusFor(charge.status, Number(charge.amount), paidAmount),
      updatedAt: new Date(),
    })
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, chargeId)));
}

function billingBreakdownForStorage(estimate: ReturnType<typeof buildBillingEstimate>) {
  return {
    pricingMode: estimate.priceMode,
    billingCycle: estimate.billingCycle,
    lines: estimate.lines.map((line) => ({
      kind: line.kind,
      periodStartDate: line.periodStartDate,
      periodEndDate: line.periodEndDate,
      scheduledServiceCount: line.scheduledServiceCount,
      calculatedBaseAmount: moneyString(line.calculatedBaseAmount),
      finalBaseAmount: moneyString(line.finalBaseAmount),
      discountAmount: moneyString(line.discountAmount),
      discountedBaseAmount: moneyString(line.discountedBaseAmount),
      taxAmount: moneyString(line.taxAmount),
      totalAmount: moneyString(line.totalAmount),
    })),
  };
}

function todayInIndia() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Calcutta",
    year: "numeric",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function chargePeriodKey(periodStartDate: string, periodEndDate: string) {
  return `${periodStartDate}:${periodEndDate}`;
}

function isEditableBillingCharge(charge: {
  allocationCount: number;
  chargeType: "billing" | "adjustment";
  periodStartDate: string;
  status: string;
}, today: string) {
  return (
    charge.chargeType === "billing" &&
    compareDateString(charge.periodStartDate, today) >= 0 &&
    charge.allocationCount === 0 &&
    charge.status === "unpaid"
  );
}

async function reconcileSubscriptionCharges(
  tenantId: string,
  subscription: {
    billingBreakdown: ReturnType<typeof billingBreakdownForStorage>;
    customerId: string;
    id: string;
  },
) {
  const rows = subscription.billingBreakdown.lines;

  if (rows.length === 0) {
    throw new Error("Subscription does not have a billing breakdown to sync.");
  }

  const today = todayInIndia();
  const chargeRows = await db
    .select({
      id: subscriptionCharges.id,
      amount: subscriptionCharges.amount,
      chargeType: subscriptionCharges.chargeType,
      periodStartDate: subscriptionCharges.periodStartDate,
      periodEndDate: subscriptionCharges.periodEndDate,
      status: subscriptionCharges.status,
      adjustmentSource: subscriptionCharges.adjustmentSource,
    })
    .from(subscriptionCharges)
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.subscriptionId, subscription.id)));
  const chargeIds = chargeRows.map((charge) => charge.id);
  const allocationRows =
    chargeIds.length === 0
      ? []
      : await db
          .select({
            amount: paymentAllocations.amount,
            subscriptionChargeId: paymentAllocations.subscriptionChargeId,
          })
          .from(paymentAllocations)
          .where(and(eq(paymentAllocations.tenantId, tenantId), inArray(paymentAllocations.subscriptionChargeId, chargeIds)));
  const allocationCounts = new Map<string, number>();

  for (const allocation of allocationRows) {
    if (!allocation.subscriptionChargeId) {
      continue;
    }

    allocationCounts.set(allocation.subscriptionChargeId, (allocationCounts.get(allocation.subscriptionChargeId) ?? 0) + 1);
  }

  const charges = chargeRows.map((charge) => ({
    ...charge,
    allocationCount: allocationCounts.get(charge.id) ?? 0,
  }));
  const billingByPeriod = new Map(
    charges
      .filter((charge) => charge.chargeType === "billing")
      .map((charge) => [chargePeriodKey(charge.periodStartDate, charge.periodEndDate), charge]),
  );
  const desiredKeys = new Set(rows.map((line) => chargePeriodKey(line.periodStartDate, line.periodEndDate)));
  const syncedChargeIds: string[] = [];
  let lockedFutureDelta = 0;

  for (const line of rows) {
    const key = chargePeriodKey(line.periodStartDate, line.periodEndDate);
    const existing = billingByPeriod.get(key);
    const desiredAmount = Number(line.totalAmount);

    if (!existing) {
      if (compareDateString(line.periodStartDate, today) < 0) {
        continue;
      }

      const [charge] = await db
        .insert(subscriptionCharges)
        .values({
          tenantId,
          subscriptionId: subscription.id,
          customerId: subscription.customerId,
          periodStartDate: line.periodStartDate,
          periodEndDate: line.periodEndDate,
          dueDate: line.periodStartDate,
          amount: line.totalAmount,
          chargeType: "billing",
          status: "unpaid",
          notes: line.kind === "cycle" ? "Billing cycle" : "Billing remainder",
        })
        .returning({ id: subscriptionCharges.id });

      syncedChargeIds.push(charge.id);
      continue;
    }

    if (isEditableBillingCharge(existing, today)) {
      await db
        .update(subscriptionCharges)
        .set({
          dueDate: line.periodStartDate,
          amount: line.totalAmount,
          notes: line.kind === "cycle" ? "Billing cycle" : "Billing remainder",
          updatedAt: new Date(),
        })
        .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, existing.id)));
      syncedChargeIds.push(existing.id);
      await recalculateChargeStatus(tenantId, existing.id);
    } else if (compareDateString(existing.periodStartDate, today) >= 0) {
      lockedFutureDelta += desiredAmount - Number(existing.amount);
    }
  }

  for (const charge of charges) {
    if (
      charge.chargeType !== "billing" ||
      desiredKeys.has(chargePeriodKey(charge.periodStartDate, charge.periodEndDate)) ||
      compareDateString(charge.periodStartDate, today) < 0
    ) {
      continue;
    }

    if (isEditableBillingCharge(charge, today)) {
      await db
        .delete(subscriptionCharges)
        .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, charge.id)));
    } else {
      lockedFutureDelta -= Number(charge.amount);
    }
  }

  const existingAdjustmentTotal = charges
    .filter((charge) => (
      charge.chargeType === "adjustment" &&
      charge.adjustmentSource === "billing_reconcile" &&
      charge.status !== "cancelled" &&
      compareDateString(charge.periodStartDate, today) >= 0
    ))
    .reduce((sum, charge) => sum + Number(charge.amount), 0);
  const adjustmentAmount = Number(moneyString(lockedFutureDelta - existingAdjustmentTotal));

  if (Math.abs(adjustmentAmount) >= 0.01) {
    const [charge] = await db
      .insert(subscriptionCharges)
      .values({
        tenantId,
        subscriptionId: subscription.id,
        customerId: subscription.customerId,
        periodStartDate: today,
        periodEndDate: today,
        dueDate: today,
        amount: moneyString(adjustmentAmount),
        chargeType: "adjustment",
        status: adjustmentAmount > 0 ? "unpaid" : "paid",
        notes: adjustmentAmount > 0 ? "Billing adjustment - additional amount due" : "Billing adjustment - credit/refund tracking",
        adjustmentReason: "Subscription contract changed after future charge was locked.",
        adjustmentSource: "billing_reconcile",
      })
      .returning({ id: subscriptionCharges.id });

    syncedChargeIds.push(charge.id);
  }

  return syncedChargeIds;
}

export async function createSubscription(input: CreateSubscriptionInput) {
  const { tenant, tenantId } = await getAuthenticatedTenant();
  const data = createSubscriptionInputSchema.parse(input);

  if (compareDateString(data.endDate, data.startDate) < 0) {
    throw new Error("End date must be after the start date.");
  }

  if (data.service.sourceType === "plan" && !tenant.settings.enableSubscriptionPlans) {
    throw new Error("Subscription plans are disabled for this workspace.");
  }

  if (data.service.sourceType === "product" && !tenant.settings.enableRecurringProducts) {
    throw new Error("Recurring products are disabled for this workspace.");
  }

  if (data.service.frequency === "custom_days" && (!data.service.daysOfWeek || data.service.daysOfWeek.length === 0)) {
    throw new Error("Select at least one day for custom day services.");
  }

  if (data.priceMode === "fixed_cycle_price") {
    if (!isValidFixedStartDate(data.service.frequency, data.service.daysOfWeek ?? [], data.startDate)) {
      throw new Error("For fixed-cycle custom days, the start date must be the first selected weekday.");
    }

    if (!isValidFixedEndDate(data.startDate, data.endDate, data.billingCycle)) {
      throw new Error("For fixed-cycle pricing, the end date must complete full billing cycles.");
    }
  }

  const slotIds = data.service.slotId ? [data.service.slotId] : [];
  const planIds = data.service.sourceType === "plan" ? [data.service.planId] : [];
  const planVariantIds = data.service.sourceType === "plan" ? [data.service.planVariantId] : [];
  const variantIds =
    data.service.sourceType === "product" ? Array.from(new Set(data.service.items.map((item) => item.variantId))) : [];
  const [slotsById, plansById, planVariantsById, variantsById] = await Promise.all([
    getTenantSlots(tenantId, slotIds),
    getTenantPlans(tenantId, planIds),
    getTenantPlanVariants(tenantId, planVariantIds),
    getTenantVariants(tenantId, variantIds),
  ]);
  const slot = data.service.slotId ? slotsById.get(data.service.slotId) : null;

  if (data.service.slotId && !slot) {
    throw new Error("The selected fulfillment slot is no longer available.");
  }

  let normalizedService: NormalizedService;

  if (data.service.sourceType === "product") {
    const items = data.service.items.map((item) => {
      const variant = variantsById.get(item.variantId);

      if (!variant || variant.menuItemId !== item.menuItemId || variant.categoryId !== item.categoryId) {
        throw new Error("One or more recurring product items are no longer available.");
      }

      return {
        ...item,
        variant,
        gross: Number(variant.price) * item.quantity,
      };
    });
    const serviceValue = items.reduce((sum, item) => sum + item.gross, 0);

    normalizedService = {
      input: data.service,
      serviceValue,
      items,
    };
  } else {
    const plan = plansById.get(data.service.planId);
    const planVariant = planVariantsById.get(data.service.planVariantId);

    if (!plan) {
      throw new Error("Subscription plan was not found for this tenant.");
    }

    if (!planVariant || planVariant.planId !== plan.id) {
      throw new Error("Plan variant was not found for this tenant.");
    }

    normalizedService = {
      input: data.service,
      serviceValue: Number(planVariant.amount),
      plan,
      planVariant,
      selectedOptionsSnapshot: selectedOptionsSnapshot(plan.optionGroups, data.service.selectedOptions),
    };
  }

  const billingEstimate = buildBillingEstimate({
    billingCycle: data.billingCycle,
    daysOfWeek: data.service.daysOfWeek ?? [],
    discountAmount: data.discountAmount,
    endDate: data.endDate,
    frequency: data.service.frequency,
    overriddenBaseAmount: data.overriddenBaseAmount,
    perServiceAmount: normalizedService.serviceValue,
    priceMode: data.priceMode,
    startDate: data.startDate,
    taxRate: data.taxRate,
  });

  if (billingEstimate.scheduledServiceCount <= 0) {
    throw new Error("The selected date range does not include any scheduled services.");
  }

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const subscription = await db.transaction(async (tx) => {
        const subscriptionNumber = await nextSubscriptionNumber(tx, tenantId, data.startDate);
        let customer: TenantCustomer;
        let fallbackAddress: TenantAddress | null = null;

        if (data.customer.mode === "existing") {
          customer = await getExistingCustomer(tenantId, data.customer.customerId);

          if (data.customer.newAddress) {
            if (data.customer.newAddress.isDefault) {
              await tx
                .update(customerAddresses)
                .set({ isDefault: false, updatedAt: new Date() })
                .where(and(eq(customerAddresses.tenantId, tenantId), eq(customerAddresses.customerId, customer.id)));
            }

            const [createdAddress] = await tx
              .insert(customerAddresses)
              .values({
                tenantId,
                customerId: customer.id,
                ...data.customer.newAddress,
              })
              .returning({
                id: customerAddresses.id,
                label: customerAddresses.label,
                recipientName: customerAddresses.recipientName,
                phone: customerAddresses.phone,
                line1: customerAddresses.line1,
                line2: customerAddresses.line2,
                landmark: customerAddresses.landmark,
                city: customerAddresses.city,
                state: customerAddresses.state,
                pincode: customerAddresses.pincode,
                deliveryInstructions: customerAddresses.deliveryInstructions,
              });

            fallbackAddress = createdAddress;
          } else if (data.customer.addressId) {
            fallbackAddress = await getExistingAddress(tenantId, customer.id, data.customer.addressId);
          }
        } else {
          const phoneNormalized = normalizePhone(data.customer.phone);
          const [createdCustomer] = await tx
            .insert(customers)
            .values({
              tenantId,
              name: data.customer.name,
              phone: data.customer.phone,
              phoneNormalized,
            })
            .returning({
              id: customers.id,
              name: customers.name,
              phone: customers.phone,
              phoneNormalized: customers.phoneNormalized,
            });

          customer = createdCustomer;

          if (data.customer.address) {
            const [createdAddress] = await tx
              .insert(customerAddresses)
              .values({
                tenantId,
                customerId: customer.id,
                ...data.customer.address,
                isDefault: true,
              })
              .returning({
                id: customerAddresses.id,
                label: customerAddresses.label,
                recipientName: customerAddresses.recipientName,
                phone: customerAddresses.phone,
                line1: customerAddresses.line1,
                line2: customerAddresses.line2,
                landmark: customerAddresses.landmark,
                city: customerAddresses.city,
                state: customerAddresses.state,
                pincode: customerAddresses.pincode,
                deliveryInstructions: customerAddresses.deliveryInstructions,
              });

            fallbackAddress = createdAddress;
          }
        }

        const [createdSubscription] = await tx
          .insert(subscriptions)
          .values({
            tenantId,
            subscriptionNumber,
            customerId: customer.id,
            status: data.status,
            startDate: data.startDate,
            endDate: data.endDate,
            billingCycle: data.billingCycle,
            priceMode: data.priceMode,
            perServiceAmount: moneyString(billingEstimate.perServiceAmount),
            scheduledServiceCount: billingEstimate.scheduledServiceCount,
            calculatedBaseAmount: moneyString(billingEstimate.calculatedBaseAmount),
            overriddenBaseAmount:
              billingEstimate.overriddenBaseAmount === null ? null : moneyString(billingEstimate.overriddenBaseAmount),
            finalBaseAmount: moneyString(billingEstimate.finalBaseAmount),
            discountAmount: moneyString(billingEstimate.discountAmount),
            discountedBaseAmount: moneyString(billingEstimate.discountedBaseAmount),
            taxRateSnapshot: moneyString(billingEstimate.taxRate),
            taxAmount: moneyString(billingEstimate.taxAmount),
            totalAmount: moneyString(billingEstimate.totalAmount),
            effectivePerServiceAmount: moneyString(billingEstimate.effectivePerServiceAmount),
            billingBreakdown: billingBreakdownForStorage(billingEstimate),
            notes: data.notes,
          })
          .returning({ id: subscriptions.id });

        let address: TenantAddress | null = fallbackAddress;

        if (data.service.newAddress) {
          if (data.service.newAddress.isDefault) {
            await tx
              .update(customerAddresses)
              .set({ isDefault: false, updatedAt: new Date() })
              .where(and(eq(customerAddresses.tenantId, tenantId), eq(customerAddresses.customerId, customer.id)));
          }

          const [createdAddress] = await tx
            .insert(customerAddresses)
            .values({
              tenantId,
              customerId: customer.id,
              ...data.service.newAddress,
            })
            .returning({
              id: customerAddresses.id,
              label: customerAddresses.label,
              recipientName: customerAddresses.recipientName,
              phone: customerAddresses.phone,
              line1: customerAddresses.line1,
              line2: customerAddresses.line2,
              landmark: customerAddresses.landmark,
              city: customerAddresses.city,
              state: customerAddresses.state,
              pincode: customerAddresses.pincode,
              deliveryInstructions: customerAddresses.deliveryInstructions,
            });

          address = createdAddress;
        } else if (data.service.addressId) {
          address = await getExistingAddress(tenantId, customer.id, data.service.addressId);
        }

        if (data.service.fulfillmentMode === "delivery" && !address) {
          throw new Error("Delivery subscription services require an address.");
        }

        if ("items" in normalizedService) {
          const [createdService] = await tx
            .insert(subscriptionServices)
            .values({
              tenantId,
              subscriptionId: createdSubscription.id,
              sourceType: "product",
              planId: null,
              planVariantId: null,
              serviceName: "Recurring order",
              serviceDescription: data.service.serviceDescription,
              frequency: data.service.frequency,
              daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
              fulfillmentMode: data.service.fulfillmentMode,
              slotId: slot?.id ?? null,
              slotName: slot?.name ?? null,
              slotStartTime: slot?.startTime ?? null,
              slotEndTime: slot?.endTime ?? null,
              requestedTime: data.service.requestedTime,
              addressId: address?.id ?? null,
              deliveryAddressSnapshot: addressSnapshot(address),
              selectedOptionsSnapshot: [],
              planSnapshot: null,
              sortOrder: 0,
            })
            .returning({ id: subscriptionServices.id });

          await tx.insert(subscriptionServiceItems).values(
            normalizedService.items.map((item) => ({
              tenantId,
              subscriptionServiceId: createdService.id,
              menuItemId: item.variant.menuItemId,
              variantId: item.variant.variantId,
              categoryName: item.variant.categoryName,
              itemName: item.variant.itemName,
              variantName: item.variant.variantName,
              pricingUnit: item.variant.pricingUnit,
              quantity: toQuantityValue(item.quantity),
              unitPrice: item.variant.price,
              discountAmount: "0.00",
              taxRateSnapshot: "0.00",
              taxAmount: "0.00",
              lineTotal: moneyString(item.gross),
              selectedOptionsSnapshot: [],
              menuItemSnapshot: {
                menuItemId: item.variant.menuItemId,
                variantId: item.variant.variantId,
                itemName: item.variant.itemName,
                variantName: item.variant.variantName,
                categoryName: item.variant.categoryName,
                prepTimeMinutes: item.variant.prepTimeMinutes,
              },
              customerNote: item.customerNote,
              kitchenNote: item.kitchenNote,
              sortOrder: item.sortOrder,
            })),
          );
        } else {
          await tx.insert(subscriptionServices).values({
            tenantId,
            subscriptionId: createdSubscription.id,
            sourceType: "plan",
            planId: normalizedService.plan.id,
            planVariantId: normalizedService.planVariant.id,
            serviceName: normalizedService.plan.name,
            serviceDescription: data.service.serviceDescription ?? normalizedService.plan.description,
            frequency: data.service.frequency,
            daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
            fulfillmentMode: data.service.fulfillmentMode,
            slotId: slot?.id ?? null,
            slotName: slot?.name ?? null,
            slotStartTime: slot?.startTime ?? null,
            slotEndTime: slot?.endTime ?? null,
            requestedTime: data.service.requestedTime,
            addressId: address?.id ?? null,
            deliveryAddressSnapshot: addressSnapshot(address),
            selectedOptionsSnapshot: normalizedService.selectedOptionsSnapshot,
            planSnapshot: {
              id: normalizedService.plan.id,
              name: normalizedService.plan.name,
              description: normalizedService.plan.description,
              variantId: normalizedService.planVariant.id,
              variantName: normalizedService.planVariant.name,
              variantAmount: normalizedService.planVariant.amount,
            },
            sortOrder: 0,
          });
        }

        return { ...createdSubscription, subscriptionNumber };
      });

      revalidateSubscriptionPaths(subscription.id);
      return { id: subscription.id, subscriptionNumber: subscription.subscriptionNumber };
    } catch (error) {
      if (attempt < 5 && isUniqueSubscriptionNumberError(error)) {
        continue;
      }

      const message = error instanceof Error ? error.message : "Subscription could not be saved.";

      if (message.includes("duplicate") || message.includes("customers_tenant_phone_normalized_idx")) {
        throw new Error("A customer with this phone number already exists. Search and select that customer instead.");
      }

      if (
        message.includes("not found") ||
        message.includes("required") ||
        message.includes("disabled") ||
        message.includes("available") ||
        message.includes("Select") ||
        message.includes("date") ||
        message.includes("cycle")
      ) {
        throw error;
      }

      throw new Error("Subscription could not be saved. Check the details and try again.");
    }
  }

  throw new Error("Subscription number could not be generated. Try again.");
}

export async function updateSubscription(input: UpdateSubscriptionInput) {
  const { tenant, tenantId } = await getAuthenticatedTenant();
  const data = updateSubscriptionInputSchema.parse(input);

  const [existingSubscription] = await db
    .select({
      customerId: subscriptions.customerId,
      id: subscriptions.id,
    })
    .from(subscriptions)
    .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.id, data.id)))
    .limit(1);

  if (!existingSubscription) {
    throw new Error("Subscription was not found for this tenant.");
  }

  if (compareDateString(data.endDate, data.startDate) < 0) {
    throw new Error("End date must be after the start date.");
  }

  if (data.service.sourceType === "plan" && !tenant.settings.enableSubscriptionPlans) {
    throw new Error("Subscription plans are disabled for this workspace.");
  }

  if (data.service.sourceType === "product" && !tenant.settings.enableRecurringProducts) {
    throw new Error("Recurring products are disabled for this workspace.");
  }

  if (data.service.frequency === "custom_days" && (!data.service.daysOfWeek || data.service.daysOfWeek.length === 0)) {
    throw new Error("Select at least one day for custom day services.");
  }

  if (data.priceMode === "fixed_cycle_price") {
    if (!isValidFixedStartDate(data.service.frequency, data.service.daysOfWeek ?? [], data.startDate)) {
      throw new Error("For fixed-cycle custom days, the start date must be the first selected weekday.");
    }

    if (!isValidFixedEndDate(data.startDate, data.endDate, data.billingCycle)) {
      throw new Error("For fixed-cycle pricing, the end date must complete full billing cycles.");
    }
  }

  const slotIds = data.service.slotId ? [data.service.slotId] : [];
  const planIds = data.service.sourceType === "plan" ? [data.service.planId] : [];
  const planVariantIds = data.service.sourceType === "plan" ? [data.service.planVariantId] : [];
  const variantIds =
    data.service.sourceType === "product" ? Array.from(new Set(data.service.items.map((item) => item.variantId))) : [];
  const [slotsById, plansById, planVariantsById, variantsById] = await Promise.all([
    getTenantSlots(tenantId, slotIds),
    getTenantPlans(tenantId, planIds),
    getTenantPlanVariants(tenantId, planVariantIds),
    getTenantVariants(tenantId, variantIds),
  ]);
  const slot = data.service.slotId ? slotsById.get(data.service.slotId) : null;

  if (data.service.slotId && !slot) {
    throw new Error("The selected fulfillment slot is no longer available.");
  }

  let normalizedService: NormalizedService;

  if (data.service.sourceType === "product") {
    const items = data.service.items.map((item) => {
      const variant = variantsById.get(item.variantId);

      if (!variant || variant.menuItemId !== item.menuItemId || variant.categoryId !== item.categoryId) {
        throw new Error("One or more recurring product items are no longer available.");
      }

      return {
        ...item,
        variant,
        gross: Number(variant.price) * item.quantity,
      };
    });
    const serviceValue = items.reduce((sum, item) => sum + item.gross, 0);

    normalizedService = {
      input: data.service,
      serviceValue,
      items,
    };
  } else {
    const plan = plansById.get(data.service.planId);
    const planVariant = planVariantsById.get(data.service.planVariantId);

    if (!plan) {
      throw new Error("Subscription plan was not found for this tenant.");
    }

    if (!planVariant || planVariant.planId !== plan.id) {
      throw new Error("Plan variant was not found for this tenant.");
    }

    normalizedService = {
      input: data.service,
      serviceValue: Number(planVariant.amount),
      plan,
      planVariant,
      selectedOptionsSnapshot: selectedOptionsSnapshot(plan.optionGroups, data.service.selectedOptions),
    };
  }

  const billingEstimate = buildBillingEstimate({
    billingCycle: data.billingCycle,
    daysOfWeek: data.service.daysOfWeek ?? [],
    discountAmount: data.discountAmount,
    endDate: data.endDate,
    frequency: data.service.frequency,
    overriddenBaseAmount: data.overriddenBaseAmount,
    perServiceAmount: normalizedService.serviceValue,
    priceMode: data.priceMode,
    startDate: data.startDate,
    taxRate: data.taxRate,
  });

  if (billingEstimate.scheduledServiceCount <= 0) {
    throw new Error("The selected date range does not include any scheduled services.");
  }

  let address: TenantAddress | null = null;

  if (data.service.newAddress) {
    await db.transaction(async (tx) => {
      if (data.service.newAddress?.isDefault) {
        await tx
          .update(customerAddresses)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(and(eq(customerAddresses.tenantId, tenantId), eq(customerAddresses.customerId, existingSubscription.customerId)));
      }

      const [createdAddress] = await tx
        .insert(customerAddresses)
        .values({
          tenantId,
          customerId: existingSubscription.customerId,
          ...data.service.newAddress!,
        })
        .returning({
          id: customerAddresses.id,
          label: customerAddresses.label,
          recipientName: customerAddresses.recipientName,
          phone: customerAddresses.phone,
          line1: customerAddresses.line1,
          line2: customerAddresses.line2,
          landmark: customerAddresses.landmark,
          city: customerAddresses.city,
          state: customerAddresses.state,
          pincode: customerAddresses.pincode,
          deliveryInstructions: customerAddresses.deliveryInstructions,
        });

      address = createdAddress;
    });
  } else if (data.service.addressId) {
    address = await getExistingAddress(tenantId, existingSubscription.customerId, data.service.addressId);
  }

  if (data.service.fulfillmentMode === "delivery" && !address) {
    throw new Error("Delivery subscription services require an address.");
  }

  const serviceRows = await db
    .select({ id: subscriptionServices.id })
    .from(subscriptionServices)
    .where(and(eq(subscriptionServices.tenantId, tenantId), eq(subscriptionServices.subscriptionId, data.id)))
    .orderBy(subscriptionServices.sortOrder, subscriptionServices.createdAt)
    .limit(1);
  const primaryServiceId = serviceRows[0]?.id ?? null;

  await db.transaction(async (tx) => {
    await tx
      .update(subscriptions)
      .set({
        status: data.status,
        startDate: data.startDate,
        endDate: data.endDate,
        billingCycle: data.billingCycle,
        priceMode: data.priceMode,
        perServiceAmount: moneyString(billingEstimate.perServiceAmount),
        scheduledServiceCount: billingEstimate.scheduledServiceCount,
        calculatedBaseAmount: moneyString(billingEstimate.calculatedBaseAmount),
        overriddenBaseAmount:
          billingEstimate.overriddenBaseAmount === null ? null : moneyString(billingEstimate.overriddenBaseAmount),
        finalBaseAmount: moneyString(billingEstimate.finalBaseAmount),
        discountAmount: moneyString(billingEstimate.discountAmount),
        discountedBaseAmount: moneyString(billingEstimate.discountedBaseAmount),
        taxRateSnapshot: moneyString(billingEstimate.taxRate),
        taxAmount: moneyString(billingEstimate.taxAmount),
        totalAmount: moneyString(billingEstimate.totalAmount),
        effectivePerServiceAmount: moneyString(billingEstimate.effectivePerServiceAmount),
        billingBreakdown: billingBreakdownForStorage(billingEstimate),
        notes: data.notes,
        updatedAt: new Date(),
      })
      .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.id, data.id)));

    let serviceId = primaryServiceId;

    if (serviceId) {
      await tx
        .delete(subscriptionServiceItems)
        .where(and(eq(subscriptionServiceItems.tenantId, tenantId), eq(subscriptionServiceItems.subscriptionServiceId, serviceId)));
    }

    if ("items" in normalizedService) {
      if (serviceId) {
        await tx
          .update(subscriptionServices)
          .set({
            sourceType: "product",
            planId: null,
            planVariantId: null,
            serviceName: "Recurring order",
            serviceDescription: data.service.serviceDescription,
            frequency: data.service.frequency,
            daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
            fulfillmentMode: data.service.fulfillmentMode,
            slotId: slot?.id ?? null,
            slotName: slot?.name ?? null,
            slotStartTime: slot?.startTime ?? null,
            slotEndTime: slot?.endTime ?? null,
            requestedTime: data.service.requestedTime,
            addressId: address?.id ?? null,
            deliveryAddressSnapshot: addressSnapshot(address),
            selectedOptionsSnapshot: [],
            planSnapshot: null,
            updatedAt: new Date(),
          })
          .where(and(eq(subscriptionServices.tenantId, tenantId), eq(subscriptionServices.id, serviceId)));
      } else {
        const [createdService] = await tx
          .insert(subscriptionServices)
          .values({
            tenantId,
            subscriptionId: data.id,
            sourceType: "product",
            planId: null,
            planVariantId: null,
            serviceName: "Recurring order",
            serviceDescription: data.service.serviceDescription,
            frequency: data.service.frequency,
            daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
            fulfillmentMode: data.service.fulfillmentMode,
            slotId: slot?.id ?? null,
            slotName: slot?.name ?? null,
            slotStartTime: slot?.startTime ?? null,
            slotEndTime: slot?.endTime ?? null,
            requestedTime: data.service.requestedTime,
            addressId: address?.id ?? null,
            deliveryAddressSnapshot: addressSnapshot(address),
            selectedOptionsSnapshot: [],
            planSnapshot: null,
            sortOrder: 0,
          })
          .returning({ id: subscriptionServices.id });
        serviceId = createdService.id;
      }

      await tx.insert(subscriptionServiceItems).values(
        normalizedService.items.map((item) => ({
          tenantId,
          subscriptionServiceId: serviceId!,
          menuItemId: item.variant.menuItemId,
          variantId: item.variant.variantId,
          categoryName: item.variant.categoryName,
          itemName: item.variant.itemName,
          variantName: item.variant.variantName,
          pricingUnit: item.variant.pricingUnit,
          quantity: toQuantityValue(item.quantity),
          unitPrice: item.variant.price,
          discountAmount: "0.00",
          taxRateSnapshot: "0.00",
          taxAmount: "0.00",
          lineTotal: moneyString(item.gross),
          selectedOptionsSnapshot: [],
          menuItemSnapshot: {
            menuItemId: item.variant.menuItemId,
            variantId: item.variant.variantId,
            itemName: item.variant.itemName,
            variantName: item.variant.variantName,
            categoryName: item.variant.categoryName,
            prepTimeMinutes: item.variant.prepTimeMinutes,
          },
          customerNote: item.customerNote,
          kitchenNote: item.kitchenNote,
          sortOrder: item.sortOrder,
        })),
      );
    } else if (serviceId) {
      await tx
        .update(subscriptionServices)
        .set({
          sourceType: "plan",
          planId: normalizedService.plan.id,
          planVariantId: normalizedService.planVariant.id,
          serviceName: normalizedService.plan.name,
          serviceDescription: data.service.serviceDescription ?? normalizedService.plan.description,
          frequency: data.service.frequency,
          daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
          fulfillmentMode: data.service.fulfillmentMode,
          slotId: slot?.id ?? null,
          slotName: slot?.name ?? null,
          slotStartTime: slot?.startTime ?? null,
          slotEndTime: slot?.endTime ?? null,
          requestedTime: data.service.requestedTime,
          addressId: address?.id ?? null,
          deliveryAddressSnapshot: addressSnapshot(address),
          selectedOptionsSnapshot: normalizedService.selectedOptionsSnapshot,
          planSnapshot: {
            id: normalizedService.plan.id,
            name: normalizedService.plan.name,
            description: normalizedService.plan.description,
            variantId: normalizedService.planVariant.id,
            variantName: normalizedService.planVariant.name,
            variantAmount: normalizedService.planVariant.amount,
          },
          updatedAt: new Date(),
        })
        .where(and(eq(subscriptionServices.tenantId, tenantId), eq(subscriptionServices.id, serviceId)));
    } else {
      await tx.insert(subscriptionServices).values({
        tenantId,
        subscriptionId: data.id,
        sourceType: "plan",
        planId: normalizedService.plan.id,
        planVariantId: normalizedService.planVariant.id,
        serviceName: normalizedService.plan.name,
        serviceDescription: data.service.serviceDescription ?? normalizedService.plan.description,
        frequency: data.service.frequency,
        daysOfWeek: data.service.frequency === "custom_days" ? data.service.daysOfWeek ?? [] : null,
        fulfillmentMode: data.service.fulfillmentMode,
        slotId: slot?.id ?? null,
        slotName: slot?.name ?? null,
        slotStartTime: slot?.startTime ?? null,
        slotEndTime: slot?.endTime ?? null,
        requestedTime: data.service.requestedTime,
        addressId: address?.id ?? null,
        deliveryAddressSnapshot: addressSnapshot(address),
        selectedOptionsSnapshot: normalizedService.selectedOptionsSnapshot,
        planSnapshot: {
          id: normalizedService.plan.id,
          name: normalizedService.plan.name,
          description: normalizedService.plan.description,
          variantId: normalizedService.planVariant.id,
          variantName: normalizedService.planVariant.name,
          variantAmount: normalizedService.planVariant.amount,
        },
        sortOrder: 0,
      });
    }
  });

  await reconcileSubscriptionCharges(tenantId, {
    billingBreakdown: billingBreakdownForStorage(billingEstimate),
    customerId: existingSubscription.customerId,
    id: data.id,
  });

  revalidateSubscriptionPaths(data.id);
  return { id: data.id };
}

export async function syncSubscriptionCharges(id: string) {
  const { tenantId } = await getAuthenticatedTenant();
  const subscriptionId = idSchema.parse(id);

  const [subscription] = await db
    .select({
      billingBreakdown: subscriptions.billingBreakdown,
      customerId: subscriptions.customerId,
      id: subscriptions.id,
    })
    .from(subscriptions)
    .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.id, subscriptionId)))
    .limit(1);

  if (!subscription) {
    throw new Error("Subscription was not found for this tenant.");
  }

  const syncedChargeIds = await reconcileSubscriptionCharges(tenantId, subscription);

  revalidateSubscriptionPaths(subscriptionId);
  revalidatePath(`/customers/${subscription.customerId}`);
  return { ids: syncedChargeIds };
}

export async function deleteSubscription(id: string) {
  const { tenantId } = await getAuthenticatedTenant();
  const subscriptionId = idSchema.parse(id);

  const [linkedPayments] = await db
    .select({ total: count() })
    .from(paymentAllocations)
    .innerJoin(subscriptionCharges, eq(subscriptionCharges.id, paymentAllocations.subscriptionChargeId))
    .where(
      and(
        eq(paymentAllocations.tenantId, tenantId),
        eq(subscriptionCharges.tenantId, tenantId),
        eq(subscriptionCharges.subscriptionId, subscriptionId),
      ),
    );

  if (Number(linkedPayments?.total ?? 0) > 0) {
    throw new Error("Subscription cannot be deleted because payments are linked to its charges.");
  }

  const [subscription] = await db
    .delete(subscriptions)
    .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.id, subscriptionId)))
    .returning({ id: subscriptions.id });

  if (!subscription) {
    throw new Error("Subscription was not found for this tenant.");
  }

  revalidateSubscriptionPaths();
  return { id: subscription.id };
}
