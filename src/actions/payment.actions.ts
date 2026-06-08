"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { customers, db, paymentAllocations, payments } from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();
const paymentMethodSchema = z.enum(["upi", "cash", "bank", "bank_transfer", "card", "wallet", "other"]);
const paymentStatusSchema = z.enum(["pending", "successful", "failed", "refunded"]);

const optionalTextSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value) => (value ? value : null));

const createPaymentInputSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero.").max(99999999),
  customerId: idSchema,
  method: paymentMethodSchema,
  notes: optionalTextSchema,
  paidAt: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : null)),
  provider: optionalTextSchema,
  providerPaymentId: optionalTextSchema,
  status: paymentStatusSchema,
  upiRef: optionalTextSchema,
});

export type CreatePaymentInput = z.input<typeof createPaymentInputSchema>;

const updatePaymentInputSchema = createPaymentInputSchema.extend({
  id: idSchema,
  customerId: idSchema.optional(),
});

export type UpdatePaymentInput = z.input<typeof updatePaymentInputSchema>;

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage payments.");
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    throw new Error("Tenant profile is missing.");
  }

  return getCurrentTenantId(user);
}

function toMoneyValue(value: number) {
  return value.toFixed(2);
}

function parsePaidAt(value: string | null) {
  if (!value) {
    return null;
  }

  const paidAt = new Date(value);

  if (Number.isNaN(paidAt.getTime())) {
    throw new Error("Paid at must be a valid date and time.");
  }

  return paidAt;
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

async function assertTenantCustomer(tenantId: string, customerId: string) {
  const [customer] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    throw new Error("Customer was not found for this tenant.");
  }
}

async function paymentAllocationTotal(tenantId: string, paymentId: string) {
  const rows = await db
    .select({ amount: paymentAllocations.amount })
    .from(paymentAllocations)
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.paymentId, paymentId)));

  return rows.reduce((sum, row) => sum + Number(row.amount), 0);
}

function revalidatePaymentPaths(paymentId?: string, customerId?: string | null) {
  revalidatePath("/payments");

  if (paymentId) {
    revalidatePath(`/payments/${paymentId}`);
  }

  if (customerId) {
    revalidatePath(`/customers/${customerId}`);
  }
}

export async function createPayment(input: CreatePaymentInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = createPaymentInputSchema.parse(input);

  await assertTenantCustomer(tenantId, data.customerId);

  try {
    const paymentValues = {
      tenantId,
      amount: toMoneyValue(data.amount),
      customerId: data.customerId,
      method: data.method,
      notes: data.notes,
      paidAt: parsePaidAt(data.paidAt),
      provider: data.provider,
      providerPaymentId: data.providerPaymentId,
      status: data.status,
      upiRef: data.upiRef,
    };

    const [payment] = await db.insert(payments).values(paymentValues).returning({ id: payments.id });

    revalidatePaymentPaths(payment.id, data.customerId);
    return { id: payment.id };
  } catch (error) {
    const message = errorText(error);

    if (message.includes("paid_at") && (message.includes("not-null") || message.includes("not null"))) {
      throw new Error("Payment could not be saved because the database still requires Paid at. Run npm run db:sync to apply the latest schema.");
    }

    throw new Error("Payment could not be saved. Check the details and try again.");
  }
}

export async function updatePayment(input: UpdatePaymentInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = updatePaymentInputSchema.parse(input);

  const [existingPayment] = await db
    .select({
      id: payments.id,
      customerId: payments.customerId,
    })
    .from(payments)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, data.id)))
    .limit(1);

  if (!existingPayment) {
    throw new Error("Payment was not found for this tenant.");
  }

  const allocatedAmount = await paymentAllocationTotal(tenantId, data.id);
  const nextAmount = Number(data.amount);

  if (nextAmount < allocatedAmount) {
    throw new Error("Payment amount cannot be less than its linked allocation total.");
  }

  const nextCustomerId = data.customerId ?? existingPayment.customerId;

  if (nextCustomerId !== existingPayment.customerId && allocatedAmount > 0) {
    throw new Error("Customer cannot be changed while this payment has linked allocations.");
  }

  await assertTenantCustomer(tenantId, nextCustomerId);

  const [payment] = await db
    .update(payments)
    .set({
      amount: toMoneyValue(nextAmount),
      customerId: nextCustomerId,
      method: data.method,
      notes: data.notes,
      paidAt: parsePaidAt(data.paidAt),
      provider: data.provider,
      providerPaymentId: data.providerPaymentId,
      status: data.status,
      upiRef: data.upiRef,
    })
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, data.id)))
    .returning({ id: payments.id });

  if (!payment) {
    throw new Error("Payment was not found for this tenant.");
  }

  revalidatePaymentPaths(payment.id, nextCustomerId);
  return { id: payment.id };
}

export async function deletePayment(id: string) {
  const tenantId = await getAuthenticatedTenantId();
  const paymentId = idSchema.parse(id);

  const [payment] = await db
    .delete(payments)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, paymentId)))
    .returning({ id: payments.id });

  if (!payment) {
    throw new Error("Payment was not found for this tenant.");
  }

  revalidatePaymentPaths(payment.id);
  return { id: payment.id };
}
