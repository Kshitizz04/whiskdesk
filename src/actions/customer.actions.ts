"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  orders,
  payments,
  subscriptionCharges,
  subscriptions,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();

const optionalTextSchema = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

const addressInputSchema = z
  .object({
    city: optionalTextSchema(100),
    deliveryInstructions: optionalTextSchema(500),
    isDefault: z.boolean().default(true),
    label: z.string().trim().max(60).optional().transform((value) => (value ? value : "Home")),
    landmark: optionalTextSchema(160),
    line1: optionalTextSchema(200),
    line2: optionalTextSchema(200),
    phone: optionalTextSchema(30),
    pincode: optionalTextSchema(20),
    recipientName: optionalTextSchema(120),
    state: optionalTextSchema(100),
  })
  .optional()
  .nullable();

const createCustomerInputSchema = z.object({
  address: addressInputSchema,
  name: z.string().trim().min(1, "Customer name is required.").max(120),
  notes: optionalTextSchema(1000),
  phone: z.string().trim().min(7, "Customer phone is required.").max(30),
  tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
  whatsappPhone: optionalTextSchema(30),
});

export type CreateCustomerInput = z.input<typeof createCustomerInputSchema>;

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage customers.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return getCurrentTenantId(user);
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

function normalizeTags(tags: string[]) {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const tag of tags) {
    const trimmed = tag.trim();
    const key = trimmed.toLocaleLowerCase();

    if (trimmed && !seen.has(key)) {
      seen.add(key);
      normalized.push(trimmed);
    }
  }

  return normalized;
}

function addressHasValue(address: NonNullable<z.output<typeof addressInputSchema>>) {
  return Boolean(
    address.line1 ||
      address.line2 ||
      address.landmark ||
      address.city ||
      address.state ||
      address.pincode ||
      address.deliveryInstructions ||
      address.recipientName ||
      address.phone,
  );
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

async function linkedCustomerRecords(tenantId: string, customerId: string) {
  const [orderRows, paymentRows, subscriptionRows, chargeRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .where(and(eq(orders.tenantId, tenantId), eq(orders.customerId, customerId))),
    db
      .select({ total: count() })
      .from(payments)
      .where(and(eq(payments.tenantId, tenantId), eq(payments.customerId, customerId))),
    db
      .select({ total: count() })
      .from(subscriptions)
      .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.customerId, customerId))),
    db
      .select({ total: count() })
      .from(subscriptionCharges)
      .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.customerId, customerId))),
  ]);

  return {
    orders: Number(orderRows[0]?.total ?? 0),
    payments: Number(paymentRows[0]?.total ?? 0),
    subscriptionCharges: Number(chargeRows[0]?.total ?? 0),
    subscriptions: Number(subscriptionRows[0]?.total ?? 0),
  };
}

export async function createCustomer(input: CreateCustomerInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = createCustomerInputSchema.parse(input);
  const phoneNormalized = normalizePhone(data.phone);
  const tags = normalizeTags(data.tags);
  const address = data.address && addressHasValue(data.address) ? data.address : null;

  if (address && !address.line1) {
    throw new Error("Address line 1 is required when adding an address.");
  }

  try {
    const customer = await db.transaction(async (tx) => {
      const [createdCustomer] = await tx
        .insert(customers)
        .values({
          tenantId,
          name: data.name,
          notes: data.notes,
          phone: data.phone,
          phoneNormalized,
          tags: tags.length > 0 ? tags : null,
          whatsappPhone: data.whatsappPhone,
        })
        .returning({ id: customers.id });

      if (address) {
        const line1 = address.line1;

        if (!line1) {
          throw new Error("Address line 1 is required when adding an address.");
        }

        await tx.insert(customerAddresses).values({
          tenantId,
          customerId: createdCustomer.id,
          city: address.city,
          deliveryInstructions: address.deliveryInstructions,
          isDefault: address.isDefault,
          label: address.label,
          landmark: address.landmark,
          line1,
          line2: address.line2,
          phone: address.phone,
          pincode: address.pincode,
          recipientName: address.recipientName,
          state: address.state,
        });
      }

      return createdCustomer;
    });

    revalidatePath("/customers");
    return { id: customer.id };
  } catch (error) {
    const message = errorText(error);

    if (message.includes("duplicate") || message.includes("customers_tenant_phone_normalized_idx")) {
      throw new Error("A customer with this phone number already exists.");
    }

    throw new Error("Customer could not be saved. Check the details and try again.");
  }
}

export async function deleteCustomer(id: string) {
  const tenantId = await getAuthenticatedTenantId();
  const customerId = idSchema.parse(id);
  const linkedRecords = await linkedCustomerRecords(tenantId, customerId);
  const linkedTotal =
    linkedRecords.orders +
    linkedRecords.payments +
    linkedRecords.subscriptions +
    linkedRecords.subscriptionCharges;

  if (linkedTotal > 0) {
    throw new Error("Customer cannot be deleted because orders, payments, or subscriptions are linked to them.");
  }

  const [customer] = await db
    .delete(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .returning({ id: customers.id });

  if (!customer) {
    throw new Error("Customer was not found for this tenant.");
  }

  revalidatePath("/customers");
  return { id: customer.id };
}
