"use server";

import { and, count, eq, ilike } from "drizzle-orm";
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
  subscriptionCharges,
  subscriptionPlans,
  subscriptions,
  subscriptionServices,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();
const subscriptionStatusSchema = z.enum(["active", "paused", "ended", "cancelled"]);
const billingCycleSchema = z.enum(["weekly", "monthly", "custom"]);
const priceModeSchema = z.enum(["fixed_contract_price", "current_menu_price"]);
const frequencySchema = z.enum(["daily", "weekly", "custom", "custom_days"]);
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
    .transform((value) => (value ? value : null));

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
  quantity: z.coerce.number().positive("Quantity must be greater than zero.").max(99999),
  unitPrice: z.coerce.number().min(0).max(99999999),
  pricingUnit: z.string().trim().min(1, "Pricing unit is required.").max(40),
  frequency: frequencySchema,
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional().nullable(),
  fulfillmentMode: fulfillmentModeSchema,
  slotId: idSchema.optional().nullable(),
  requestedTime: optionalTimeSchema,
});

const serviceInputSchema = z.discriminatedUnion("sourceType", [
  serviceBaseSchema.extend({
    sourceType: z.literal("plan"),
    planId: idSchema,
  }),
  serviceBaseSchema.extend({
    sourceType: z.literal("product"),
    menuItemId: idSchema,
    variantId: idSchema,
  }),
]);

const createSubscriptionInputSchema = z.object({
  customer: customerInputSchema,
  status: subscriptionStatusSchema.default("active"),
  startDate: dateSchema,
  endDate: dateSchema.optional().nullable().transform((value) => value || null),
  billingCycle: billingCycleSchema.default("monthly"),
  priceMode: priceModeSchema.default("fixed_contract_price"),
  cycleAmount: z.coerce.number().min(0).max(99999999).default(0),
  notes: optionalTextSchema(1000),
  service: serviceInputSchema,
});

export type CreateSubscriptionInput = z.input<typeof createSubscriptionInputSchema>;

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
};

type TenantVariant = {
  variantId: string;
  variantName: string;
  price: string;
  pricingUnit: string;
  menuItemId: string;
  itemName: string;
  categoryName: string;
};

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

function toMoneyValue(value: number) {
  return value.toFixed(2);
}

function toQuantityValue(value: number) {
  return value.toFixed(3);
}

function toDatePart(value: string) {
  const [, month, day] = value.split("-");
  return `${month}${day}`;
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

async function nextSubscriptionNumber(tenantId: string, startDate: string, increment = 1) {
  const prefix = `S-${toDatePart(startDate)}-`;
  const [row] = await db
    .select({ total: count() })
    .from(subscriptions)
    .where(and(eq(subscriptions.tenantId, tenantId), ilike(subscriptions.subscriptionNumber, `${prefix}%`)));
  const sequence = Number(row?.total ?? 0) + increment;

  return `${prefix}${String(sequence).padStart(3, "0")}`;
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

async function getTenantSlot(tenantId: string, slotId: string | null | undefined) {
  if (!slotId) {
    return null;
  }

  const [slot] = await db
    .select({
      id: fulfillmentSlots.id,
      name: fulfillmentSlots.name,
      startTime: fulfillmentSlots.startTime,
      endTime: fulfillmentSlots.endTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.id, slotId), eq(fulfillmentSlots.isActive, true)))
    .limit(1);

  if (!slot) {
    throw new Error("Fulfillment slot was not found for this tenant.");
  }

  return slot;
}

async function getTenantPlan(tenantId: string, planId: string): Promise<TenantPlan> {
  const [plan] = await db
    .select({
      id: subscriptionPlans.id,
      name: subscriptionPlans.name,
      description: subscriptionPlans.description,
    })
    .from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.id, planId), eq(subscriptionPlans.isActive, true)))
    .limit(1);

  if (!plan) {
    throw new Error("Subscription plan was not found for this tenant.");
  }

  return plan;
}

async function getTenantVariant(tenantId: string, variantId: string): Promise<TenantVariant> {
  const [variant] = await db
    .select({
      variantId: menuItemVariants.id,
      variantName: menuItemVariants.name,
      price: menuItemVariants.price,
      pricingUnit: menuItemVariants.pricingUnit,
      menuItemId: menuItems.id,
      itemName: menuItems.name,
      categoryName: menuCategories.name,
    })
    .from(menuItemVariants)
    .innerJoin(menuItems, and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, menuItemVariants.menuItemId), eq(menuItems.isActive, true)))
    .innerJoin(menuCategories, and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.id, menuItems.categoryId), eq(menuCategories.isActive, true)))
    .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.id, variantId), eq(menuItemVariants.isActive, true)))
    .limit(1);

  if (!variant) {
    throw new Error("Recurring product variant was not found for this tenant.");
  }

  return variant;
}

function addressSnapshot(address: TenantAddress | null) {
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

export async function createSubscription(input: CreateSubscriptionInput) {
  const { tenant, tenantId } = await getAuthenticatedTenant();
  const data = createSubscriptionInputSchema.parse(input);

  if (data.service.sourceType === "plan" && !tenant.settings.enableSubscriptionPlans) {
    throw new Error("Subscription plans are disabled for this workspace.");
  }

  if (data.service.sourceType === "product" && !tenant.settings.enableRecurringProducts) {
    throw new Error("Recurring products are disabled for this workspace.");
  }

  if (data.service.fulfillmentMode === "delivery") {
    const hasAddress =
      data.customer.mode === "existing"
        ? Boolean(data.customer.addressId || data.customer.newAddress)
        : Boolean(data.customer.address);

    if (!hasAddress) {
      throw new Error("Delivery subscriptions require an address.");
    }
  }

  const slot = await getTenantSlot(tenantId, data.service.slotId);
  const plan = data.service.sourceType === "plan" ? await getTenantPlan(tenantId, data.service.planId) : null;
  const variant = data.service.sourceType === "product" ? await getTenantVariant(tenantId, data.service.variantId) : null;

  if (data.service.sourceType === "product" && variant?.menuItemId !== data.service.menuItemId) {
    throw new Error("Recurring product selection is no longer available.");
  }

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const subscriptionNumber = await nextSubscriptionNumber(tenantId, data.startDate, attempt);

    try {
      const subscription = await db.transaction(async (tx) => {
        let customer: TenantCustomer;
        let address: TenantAddress | null = null;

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

            address = createdAddress;
          } else if (data.customer.addressId) {
            address = await getExistingAddress(tenantId, customer.id, data.customer.addressId);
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

            address = createdAddress;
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
            cycleAmount: toMoneyValue(data.cycleAmount),
            notes: data.notes,
          })
          .returning({ id: subscriptions.id });

        await tx.insert(subscriptionServices).values({
          tenantId,
          subscriptionId: createdSubscription.id,
          sourceType: data.service.sourceType,
          planId: plan?.id ?? null,
          menuItemId: variant?.menuItemId ?? null,
          variantId: variant?.variantId ?? null,
          customName: null,
          serviceName: plan?.name ?? variant?.itemName ?? "Subscription service",
          serviceDescription: data.service.serviceDescription,
          variantName: variant?.variantName ?? null,
          categoryName: variant?.categoryName ?? null,
          pricingUnit: data.service.pricingUnit,
          quantity: toQuantityValue(data.service.quantity),
          unitPrice: toMoneyValue(data.service.unitPrice),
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
          menuItemSnapshot: variant
            ? {
                menuItemId: variant.menuItemId,
                variantId: variant.variantId,
                itemName: variant.itemName,
                variantName: variant.variantName,
                categoryName: variant.categoryName,
              }
            : null,
          planSnapshot: plan
            ? {
                id: plan.id,
                name: plan.name,
                description: plan.description,
              }
            : null,
        });

        return createdSubscription;
      });

      revalidatePath("/subscriptions");
      return { id: subscription.id, subscriptionNumber };
    } catch (error) {
      if (attempt < 5 && isUniqueSubscriptionNumberError(error)) {
        continue;
      }

      const message = error instanceof Error ? error.message : "Subscription could not be saved.";

      if (message.includes("duplicate") || message.includes("customers_tenant_phone_normalized_idx")) {
        throw new Error("A customer with this phone number already exists. Search and select that customer instead.");
      }

      if (message.includes("not found") || message.includes("required") || message.includes("disabled") || message.includes("available")) {
        throw error;
      }

      throw new Error("Subscription could not be saved. Check the details and try again.");
    }
  }

  throw new Error("Subscription number could not be generated. Try again.");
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

  revalidatePath("/subscriptions");
  return { id: subscription.id };
}
