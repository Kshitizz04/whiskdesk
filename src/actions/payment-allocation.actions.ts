"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customers,
  db,
  orders,
  paymentAllocations,
  payments,
  subscriptionCharges,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

const idSchema = z.string().uuid();
const paymentMethodSchema = z.enum(["upi", "cash", "bank", "bank_transfer", "card", "wallet", "other"]);
const paymentStatusSchema = z.enum(["pending", "successful", "failed", "refunded"]);
const optionalTextSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((value) => (value ? value : null));
const optionalPaidAtSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value ? value : null));

const createTargetPaymentSchema = z.object({
  allocationAmount: z.coerce.number().positive().max(99999999).optional().nullable(),
  amount: z.coerce.number().positive("Amount must be greater than zero.").max(99999999),
  method: paymentMethodSchema,
  notes: optionalTextSchema,
  paidAt: optionalPaidAtSchema,
  provider: optionalTextSchema,
  providerPaymentId: optionalTextSchema,
  status: paymentStatusSchema,
  upiRef: optionalTextSchema,
});

const createPaymentForOrderSchema = createTargetPaymentSchema.extend({
  orderId: idSchema,
});

const createPaymentForSubscriptionChargeSchema = createTargetPaymentSchema.extend({
  subscriptionChargeId: idSchema,
});

const linkPaymentToOrderSchema = z.object({
  amount: z.coerce.number().positive().max(99999999),
  orderId: idSchema,
  paymentId: idSchema,
});

const linkPaymentToSubscriptionChargeSchema = z.object({
  amount: z.coerce.number().positive().max(99999999),
  paymentId: idSchema,
  subscriptionChargeId: idSchema,
});

const movePaymentAllocationSchema = z
  .object({
    allocationId: idSchema,
    amount: z.coerce.number().positive().max(99999999).optional().nullable(),
    orderId: idSchema.optional().nullable(),
    subscriptionChargeId: idSchema.optional().nullable(),
  })
  .refine((value) => Boolean(value.orderId) !== Boolean(value.subscriptionChargeId), {
    message: "Select one allocation target.",
  });

const updatePaymentAllocationSchema = z.object({
  allocationId: idSchema,
  amount: z.coerce.number().positive().max(99999999),
});

export type CreatePaymentForOrderInput = z.input<typeof createPaymentForOrderSchema>;
export type CreatePaymentForSubscriptionChargeInput = z.input<typeof createPaymentForSubscriptionChargeSchema>;
export type LinkPaymentToOrderInput = z.input<typeof linkPaymentToOrderSchema>;
export type LinkPaymentToSubscriptionChargeInput = z.input<typeof linkPaymentToSubscriptionChargeSchema>;
export type MovePaymentAllocationInput = z.input<typeof movePaymentAllocationSchema>;
export type UpdatePaymentAllocationInput = z.input<typeof updatePaymentAllocationSchema>;

type TargetRef =
  | { kind: "order"; id: string; customerId: string; amount: number }
  | { kind: "subscriptionCharge"; id: string; customerId: string; amount: number; subscriptionId: string };

type AllocationTargetRef =
  | { orderId: string; subscriptionChargeId: null }
  | { orderId: null; subscriptionChargeId: string };

async function getAuthenticatedTenantId() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must be signed in to manage payment links.");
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

function orderPaymentStatusFor(totalAmount: number, paidAmount: number) {
  if (totalAmount <= 0 || paidAmount >= totalAmount) {
    return "paid" as const;
  }

  if (paidAmount > 0) {
    return "partial" as const;
  }

  return "unpaid" as const;
}

function chargePaymentStatusFor(currentStatus: string, totalAmount: number, paidAmount: number) {
  if (currentStatus === "cancelled") {
    return "cancelled" as const;
  }

  if (totalAmount <= 0 || paidAmount >= totalAmount) {
    return "paid" as const;
  }

  if (paidAmount > 0) {
    return "partial" as const;
  }

  return "unpaid" as const;
}

async function getPayment(tenantId: string, paymentId: string) {
  const [payment] = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      customerId: payments.customerId,
      status: payments.status,
    })
    .from(payments)
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, paymentId)))
    .limit(1);

  if (!payment) {
    throw new Error("Payment was not found for this tenant.");
  }

  return payment;
}

async function getOrderTarget(tenantId: string, orderId: string): Promise<TargetRef> {
  const [order] = await db
    .select({
      amount: orders.totalAmount,
      customerId: orders.customerId,
      id: orders.id,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, orderId)))
    .limit(1);

  if (!order) {
    throw new Error("Order was not found for this tenant.");
  }

  return { kind: "order", id: order.id, customerId: order.customerId, amount: Number(order.amount) };
}

async function getSubscriptionChargeTarget(tenantId: string, subscriptionChargeId: string): Promise<TargetRef> {
  const [charge] = await db
    .select({
      amount: subscriptionCharges.amount,
      customerId: subscriptionCharges.customerId,
      id: subscriptionCharges.id,
      subscriptionId: subscriptionCharges.subscriptionId,
    })
    .from(subscriptionCharges)
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, subscriptionChargeId)))
    .limit(1);

  if (!charge) {
    throw new Error("Subscription charge was not found for this tenant.");
  }

  return {
    kind: "subscriptionCharge",
    id: charge.id,
    customerId: charge.customerId,
    amount: Number(charge.amount),
    subscriptionId: charge.subscriptionId,
  };
}

async function getAllocation(tenantId: string, allocationId: string) {
  const [allocation] = await db
    .select({
      amount: paymentAllocations.amount,
      id: paymentAllocations.id,
      orderId: paymentAllocations.orderId,
      paymentId: paymentAllocations.paymentId,
      subscriptionChargeId: paymentAllocations.subscriptionChargeId,
    })
    .from(paymentAllocations)
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, allocationId)))
    .limit(1);

  if (!allocation) {
    throw new Error("Payment allocation was not found for this tenant.");
  }

  return allocation;
}

async function allocatedPaymentAmount(tenantId: string, paymentId: string, excludeAllocationId?: string) {
  const rows = await db
    .select({
      amount: paymentAllocations.amount,
      id: paymentAllocations.id,
    })
    .from(paymentAllocations)
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.paymentId, paymentId)));

  return rows.reduce((sum, row) => {
    if (excludeAllocationId && row.id === excludeAllocationId) {
      return sum;
    }

    return sum + Number(row.amount);
  }, 0);
}

async function allocatedTargetAmount(tenantId: string, target: TargetRef, excludeAllocationId?: string) {
  const rows = await db
    .select({
      amount: paymentAllocations.amount,
      id: paymentAllocations.id,
    })
    .from(paymentAllocations)
    .where(
      target.kind === "order"
        ? and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.orderId, target.id))
        : and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.subscriptionChargeId, target.id)),
    );

  return rows.reduce((sum, row) => {
    if (excludeAllocationId && row.id === excludeAllocationId) {
      return sum;
    }

    return sum + Number(row.amount);
  }, 0);
}

async function successfulTargetAmount(tenantId: string, target: TargetRef) {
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
    .where(
      target.kind === "order"
        ? and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.orderId, target.id))
        : and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.subscriptionChargeId, target.id)),
    );

  return rows.reduce((sum, row) => sum + Number(row.amount), 0);
}

async function assertAllocationAllowed(
  tenantId: string,
  paymentId: string,
  target: TargetRef,
  amount: number,
  excludeAllocationId?: string,
) {
  const payment = await getPayment(tenantId, paymentId);

  if (payment.customerId !== target.customerId) {
    throw new Error("Only same-customer payments can be linked.");
  }

  const paymentUsed = await allocatedPaymentAmount(tenantId, paymentId, excludeAllocationId);
  const targetUsed = await allocatedTargetAmount(tenantId, target, excludeAllocationId);

  if (paymentUsed + amount > Number(payment.amount)) {
    throw new Error("Allocation exceeds the payment's unlinked balance.");
  }

  if (targetUsed + amount > target.amount) {
    throw new Error("Allocation exceeds the target amount.");
  }

  return payment;
}

async function recalculateTargetStatus(tenantId: string, target: TargetRef | null) {
  if (!target) {
    return;
  }

  const paidAmount = await successfulTargetAmount(tenantId, target);

  if (target.kind === "order") {
    await db
      .update(orders)
      .set({
        paymentStatus: orderPaymentStatusFor(target.amount, paidAmount),
        updatedAt: new Date(),
      })
      .where(and(eq(orders.tenantId, tenantId), eq(orders.id, target.id)));
    return;
  }

  const [charge] = await db
    .select({ status: subscriptionCharges.status })
    .from(subscriptionCharges)
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, target.id)))
    .limit(1);

  await db
    .update(subscriptionCharges)
    .set({
      status: chargePaymentStatusFor(charge?.status ?? "unpaid", target.amount, paidAmount),
      updatedAt: new Date(),
    })
    .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.id, target.id)));
}

async function targetFromAllocation(tenantId: string, allocation: { orderId: string | null; subscriptionChargeId: string | null }) {
  if (allocation.orderId) {
    return getOrderTarget(tenantId, allocation.orderId);
  }

  if (allocation.subscriptionChargeId) {
    return getSubscriptionChargeTarget(tenantId, allocation.subscriptionChargeId);
  }

  return null;
}

function targetColumns(target: TargetRef): AllocationTargetRef {
  if (target.kind === "order") {
    return { orderId: target.id, subscriptionChargeId: null };
  }

  return { orderId: null, subscriptionChargeId: target.id };
}

function revalidateAllocationPaths(paymentId?: string, targets: (TargetRef | null)[] = []) {
  revalidatePath("/payments");
  revalidatePath("/orders");
  revalidatePath("/subscriptions");
  revalidatePath("/prep-board");

  if (paymentId) {
    revalidatePath(`/payments/${paymentId}`);
  }

  for (const target of targets) {
    if (!target) {
      continue;
    }

    revalidatePath(`/customers/${target.customerId}`);

    if (target.kind === "order") {
      revalidatePath(`/orders/${target.id}`);
    } else {
      revalidatePath(`/subscriptions/${target.subscriptionId}`);
    }
  }
}

async function ensureTenantCustomer(tenantId: string, customerId: string) {
  const [customer] = await db
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    throw new Error("Customer was not found for this tenant.");
  }
}

async function createPaymentForTarget(
  tenantId: string,
  target: TargetRef,
  data: z.output<typeof createTargetPaymentSchema>,
) {
  await ensureTenantCustomer(tenantId, target.customerId);

  const allocationAmount = data.allocationAmount ?? data.amount;

  if (allocationAmount > data.amount) {
    throw new Error("Allocation amount cannot exceed payment amount.");
  }

  const targetUsed = await allocatedTargetAmount(tenantId, target);

  if (targetUsed + allocationAmount > target.amount) {
    throw new Error("Allocation exceeds the target amount.");
  }

  const payment = await db.transaction(async (tx) => {
    const [createdPayment] = await tx
      .insert(payments)
      .values({
        tenantId,
        amount: toMoneyValue(data.amount),
        customerId: target.customerId,
        method: data.method,
        notes: data.notes,
        paidAt: parsePaidAt(data.paidAt),
        provider: data.provider,
        providerPaymentId: data.providerPaymentId,
        status: data.status,
        upiRef: data.upiRef,
      })
      .returning({ id: payments.id });

    await tx.insert(paymentAllocations).values({
      tenantId,
      paymentId: createdPayment.id,
      amount: toMoneyValue(allocationAmount),
      ...targetColumns(target),
    });

    return createdPayment;
  });

  await recalculateTargetStatus(tenantId, target);
  revalidateAllocationPaths(payment.id, [target]);
  return { id: payment.id };
}

export async function createPaymentForOrder(input: CreatePaymentForOrderInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = createPaymentForOrderSchema.parse(input);
  const target = await getOrderTarget(tenantId, data.orderId);

  return createPaymentForTarget(tenantId, target, data);
}

export async function createPaymentForSubscriptionCharge(input: CreatePaymentForSubscriptionChargeInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = createPaymentForSubscriptionChargeSchema.parse(input);
  const target = await getSubscriptionChargeTarget(tenantId, data.subscriptionChargeId);

  return createPaymentForTarget(tenantId, target, data);
}

export async function linkPaymentToOrder(input: LinkPaymentToOrderInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = linkPaymentToOrderSchema.parse(input);
  const target = await getOrderTarget(tenantId, data.orderId);

  await assertAllocationAllowed(tenantId, data.paymentId, target, data.amount);

  const [allocation] = await db
    .insert(paymentAllocations)
    .values({
      tenantId,
      paymentId: data.paymentId,
      amount: toMoneyValue(data.amount),
      orderId: target.id,
      subscriptionChargeId: null,
    })
    .returning({ id: paymentAllocations.id });

  await recalculateTargetStatus(tenantId, target);
  revalidateAllocationPaths(data.paymentId, [target]);
  return { id: allocation.id };
}

export async function linkPaymentToSubscriptionCharge(input: LinkPaymentToSubscriptionChargeInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = linkPaymentToSubscriptionChargeSchema.parse(input);
  const target = await getSubscriptionChargeTarget(tenantId, data.subscriptionChargeId);

  await assertAllocationAllowed(tenantId, data.paymentId, target, data.amount);

  const [allocation] = await db
    .insert(paymentAllocations)
    .values({
      tenantId,
      paymentId: data.paymentId,
      amount: toMoneyValue(data.amount),
      orderId: null,
      subscriptionChargeId: target.id,
    })
    .returning({ id: paymentAllocations.id });

  await recalculateTargetStatus(tenantId, target);
  revalidateAllocationPaths(data.paymentId, [target]);
  return { id: allocation.id };
}

export async function updatePaymentAllocation(input: UpdatePaymentAllocationInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = updatePaymentAllocationSchema.parse(input);
  const allocation = await getAllocation(tenantId, data.allocationId);
  const target = await targetFromAllocation(tenantId, allocation);

  if (!target) {
    throw new Error("Payment allocation target is missing.");
  }

  await assertAllocationAllowed(tenantId, allocation.paymentId, target, data.amount, allocation.id);

  await db
    .update(paymentAllocations)
    .set({ amount: toMoneyValue(data.amount) })
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, allocation.id)));

  await recalculateTargetStatus(tenantId, target);
  revalidateAllocationPaths(allocation.paymentId, [target]);
  return { id: allocation.id };
}

export async function movePaymentAllocation(input: MovePaymentAllocationInput) {
  const tenantId = await getAuthenticatedTenantId();
  const data = movePaymentAllocationSchema.parse(input);
  const allocation = await getAllocation(tenantId, data.allocationId);
  const previousTarget = await targetFromAllocation(tenantId, allocation);
  const nextTarget = data.orderId
    ? await getOrderTarget(tenantId, data.orderId)
    : await getSubscriptionChargeTarget(tenantId, data.subscriptionChargeId!);
  const amount = data.amount ?? Number(allocation.amount);

  await assertAllocationAllowed(tenantId, allocation.paymentId, nextTarget, amount, allocation.id);

  await db
    .update(paymentAllocations)
    .set({
      amount: toMoneyValue(amount),
      ...targetColumns(nextTarget),
    })
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, allocation.id)));

  await recalculateTargetStatus(tenantId, previousTarget);
  await recalculateTargetStatus(tenantId, nextTarget);
  revalidateAllocationPaths(allocation.paymentId, [previousTarget, nextTarget]);
  return { id: allocation.id };
}

export async function unlinkPaymentAllocation(id: string) {
  const tenantId = await getAuthenticatedTenantId();
  const allocationId = idSchema.parse(id);
  const allocation = await getAllocation(tenantId, allocationId);
  const target = await targetFromAllocation(tenantId, allocation);

  await db
    .delete(paymentAllocations)
    .where(and(eq(paymentAllocations.tenantId, tenantId), eq(paymentAllocations.id, allocationId)));

  await recalculateTargetStatus(tenantId, target);
  revalidateAllocationPaths(allocation.paymentId, [target]);
  return { id: allocationId };
}
