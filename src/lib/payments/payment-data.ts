import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
} from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customers,
  db,
  orders,
  paymentAllocations,
  payments,
  subscriptionCharges,
  subscriptions,
} from "@/lib/db";
import {
  paymentMethodOptions,
  paymentStatusOptions,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/payments/payment-options";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type PaymentListFilters = {
  createdFrom: string;
  createdTo: string;
  maxAmount: string;
  method: PaymentMethod | "all";
  minAmount: string;
  page: number;
  pageSize: number;
  q: string;
  status: PaymentStatus | "all";
};

export type PaymentListRow = {
  id: string;
  amount: string;
  createdAt: Date;
  customerId: string;
  customerName: string;
  customerPhone: string;
  method: PaymentMethod;
  notes: string | null;
  paidAt: Date | null;
  provider: string | null;
  providerPaymentId: string | null;
  status: PaymentStatus;
  upiRef: string | null;
  allocationLabel: string | null;
  allocationState: "paid" | "partial" | "unpaid" | null;
};

export type PaymentListMetrics = {
  collectedThisMonth: string;
  pendingAmount: string;
};

export type PaymentCustomerOption = {
  id: string;
  label: string;
  phone: string;
};

export type PaymentManagementData =
  | {
      status: "authenticated";
      customers: PaymentCustomerOption[];
      filters: PaymentListFilters;
      metrics: PaymentListMetrics;
      pageCount: number;
      payments: PaymentListRow[];
      total: number;
    }
  | {
      status: "missing_tenant" | "unauthenticated";
      customers: [];
      filters: PaymentListFilters;
      metrics: PaymentListMetrics;
      pageCount: 0;
      payments: [];
      total: 0;
    };

export type PaymentDetail = {
  id: string;
  amount: string;
  createdAt: Date;
  customerId: string;
  method: PaymentMethod;
  notes: string | null;
  paidAt: Date | null;
  provider: string | null;
  providerPaymentId: string | null;
  status: PaymentStatus;
  upiRef: string | null;
  allocatedAmount: string;
  unallocatedAmount: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    whatsappPhone: string | null;
  };
  customerOptions: PaymentCustomerOption[];
  allocations: {
    id: string;
    amount: string;
    orderId: string | null;
    subscriptionChargeId: string | null;
    targetAmount: string;
    targetLabel: string;
    targetStatus: string;
    targetType: "order" | "subscriptionCharge";
    subscriptionId: string | null;
  }[];
  availableOrders: {
    id: string;
    orderNumber: string;
    paymentStatus: string;
    remainingAmount: string;
    totalAmount: string;
  }[];
  availableSubscriptionCharges: {
    id: string;
    amount: string;
    periodEndDate: string;
    periodStartDate: string;
    remainingAmount: string;
    status: string;
    subscriptionId: string;
    subscriptionNumber: string;
  }[];
} | null;

const defaultFilters: PaymentListFilters = {
  createdFrom: "",
  createdTo: "",
  maxAmount: "",
  method: "all",
  minAmount: "",
  page: 1,
  pageSize: 10,
  q: "",
  status: "all",
};
const emptyMetrics: PaymentListMetrics = {
  collectedThisMonth: "0",
  pendingAmount: "0",
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveInt(
  value: string | string[] | undefined,
  fallback: number,
) {
  const parsed = Number(firstParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseEnum<T extends string>(
  value: string | string[] | undefined,
  options: readonly { value: T }[],
  fallback: T | "all",
) {
  const rawValue = firstParam(value);
  return options.some((option) => option.value === rawValue)
    ? (rawValue as T)
    : fallback;
}

function parseDateStart(value: string) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDateEnd(value: string) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T23:59:59.999Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseAmount(value: string) {
  if (!value) {
    return null;
  }

  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount.toFixed(2) : null;
}

export function parsePaymentFilters(
  searchParams: Record<string, string | string[] | undefined>,
): PaymentListFilters {
  return {
    createdFrom: firstParam(searchParams.createdFrom)?.trim() ?? "",
    createdTo: firstParam(searchParams.createdTo)?.trim() ?? "",
    maxAmount: firstParam(searchParams.maxAmount)?.trim() ?? "",
    method: parseEnum(
      firstParam(searchParams.method),
      paymentMethodOptions,
      "all",
    ),
    minAmount: firstParam(searchParams.minAmount)?.trim() ?? "",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(
      parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize),
      50,
    ),
    q: firstParam(searchParams.q)?.trim() ?? "",
    status: parseEnum(
      firstParam(searchParams.status),
      paymentStatusOptions,
      "all",
    ),
  };
}

export async function getPaymentManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<PaymentManagementData> {
  const filters = parsePaymentFilters(searchParams);
  const user = await getCurrentUser();

  if (!user) {
    return {
      status: "unauthenticated",
      customers: [],
      filters,
      metrics: emptyMetrics,
      pageCount: 0,
      payments: [],
      total: 0,
    };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return {
      status: "missing_tenant",
      customers: [],
      filters,
      metrics: emptyMetrics,
      pageCount: 0,
      payments: [],
      total: 0,
    };
  }

  const tenantId = getCurrentTenantId(user);
  const minAmount = parseAmount(filters.minAmount);
  const maxAmount = parseAmount(filters.maxAmount);
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  const conditions = [
    eq(payments.tenantId, tenantId),
    eq(customers.tenantId, tenantId),
  ];

  if (filters.status !== "all") {
    conditions.push(eq(payments.status, filters.status));
  }

  if (filters.method !== "all") {
    conditions.push(eq(payments.method, filters.method));
  }

  if (minAmount) {
    conditions.push(gte(payments.amount, minAmount));
  }

  if (maxAmount) {
    conditions.push(lte(payments.amount, maxAmount));
  }

  if (createdFrom) {
    conditions.push(gte(payments.createdAt, createdFrom));
  }

  if (createdTo) {
    conditions.push(lte(payments.createdAt, createdTo));
  }

  if (filters.q) {
    conditions.push(ilike(customers.name, `%${filters.q}%`));
  }

  const whereClause = and(...conditions);
  const [countRows, customerRows, metricPayments] = await Promise.all([
    db
      .select({ total: count() })
      .from(payments)
      .innerJoin(customers, eq(payments.customerId, customers.id))
      .where(whereClause),
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
      })
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .orderBy(asc(customers.name)),
    db
      .select({
        amount: payments.amount,
        createdAt: payments.createdAt,
        status: payments.status,
      })
      .from(payments)
      .where(eq(payments.tenantId, tenantId)),
  ]);
  const totalRows = Number(countRows[0]?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(totalRows / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const offset = (page - 1) * filters.pageSize;

  const paymentRows = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      createdAt: payments.createdAt,
      customerId: payments.customerId,
      customerName: customers.name,
      customerPhone: customers.phone,
      method: payments.method,
      notes: payments.notes,
      paidAt: payments.paidAt,
      provider: payments.provider,
      providerPaymentId: payments.providerPaymentId,
      status: payments.status,
      upiRef: payments.upiRef,
    })
    .from(payments)
    .innerJoin(customers, eq(payments.customerId, customers.id))
    .where(whereClause)
    .orderBy(desc(payments.createdAt))
    .limit(filters.pageSize)
    .offset(offset);

  const paymentIds = paymentRows.map((payment) => payment.id);
  const allocationRows = paymentIds.length
    ? await db
        .select({
          paymentId: paymentAllocations.paymentId,
          orderId: paymentAllocations.orderId,
          subscriptionChargeId: paymentAllocations.subscriptionChargeId,
        })
        .from(paymentAllocations)
        .where(
          and(
            eq(paymentAllocations.tenantId, tenantId),
            inArray(paymentAllocations.paymentId, paymentIds),
          ),
        )
    : [];
  const orderIds = allocationRows.flatMap((row) =>
    row.orderId ? [row.orderId] : [],
  );
  const chargeIds = allocationRows.flatMap((row) =>
    row.subscriptionChargeId ? [row.subscriptionChargeId] : [],
  );
  const [allocationOrders, allocationCharges] = await Promise.all([
    orderIds.length
      ? db
          .select({
            id: orders.id,
            orderNumber: orders.orderNumber,
            paymentStatus: orders.paymentStatus,
          })
          .from(orders)
          .where(
            and(eq(orders.tenantId, tenantId), inArray(orders.id, orderIds)),
          )
      : [],
    chargeIds.length
      ? db
          .select({
            id: subscriptionCharges.id,
            subscriptionNumber: subscriptions.subscriptionNumber,
            status: subscriptionCharges.status,
          })
          .from(subscriptionCharges)
          .innerJoin(
            subscriptions,
            and(
              eq(subscriptions.tenantId, tenantId),
              eq(subscriptions.id, subscriptionCharges.subscriptionId),
            ),
          )
          .where(
            and(
              eq(subscriptionCharges.tenantId, tenantId),
              inArray(subscriptionCharges.id, chargeIds),
            ),
          )
      : [],
  ]);
  const orderById = new Map(allocationOrders.map((order) => [order.id, order]));
  const chargeById = new Map(
    allocationCharges.map((charge) => [charge.id, charge]),
  );
  const allocationByPayment = new Map<
    string,
    { label: string; state: PaymentListRow["allocationState"] }
  >();
  for (const allocation of allocationRows) {
    if (allocationByPayment.has(allocation.paymentId)) continue;
    const order = allocation.orderId ? orderById.get(allocation.orderId) : null;
    const charge = allocation.subscriptionChargeId
      ? chargeById.get(allocation.subscriptionChargeId)
      : null;
    if (order)
      allocationByPayment.set(allocation.paymentId, {
        label: `Order ${order.orderNumber}`,
        state:
          order.paymentStatus === "paid"
            ? "paid"
            : order.paymentStatus === "partial"
              ? "partial"
              : "unpaid",
      });
    else if (charge)
      allocationByPayment.set(allocation.paymentId, {
        label: `Subscription ${charge.subscriptionNumber}`,
        state:
          charge.status === "paid"
            ? "paid"
            : charge.status === "partial"
              ? "partial"
              : "unpaid",
      });
  }
  const monthStart = new Date(
    Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1),
  );

  return {
    status: "authenticated",
    customers: customerRows.map((customer) => ({
      id: customer.id,
      label: customer.name,
      phone: customer.phone,
    })),
    filters: { ...filters, page },
    pageCount,
    payments: paymentRows.map((payment) => ({
      ...payment,
      allocationLabel: allocationByPayment.get(payment.id)?.label ?? null,
      allocationState: allocationByPayment.get(payment.id)?.state ?? null,
    })),
    metrics: {
      collectedThisMonth: metricPayments
        .filter(
          (payment) =>
            payment.status === "successful" && payment.createdAt >= monthStart,
        )
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
        .toFixed(2),
      pendingAmount: metricPayments
        .filter((payment) => payment.status === "pending")
        .reduce((sum, payment) => sum + Number(payment.amount), 0)
        .toFixed(2),
    },
    total: totalRows,
  };
}

export async function getPaymentExportData(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const filters = parsePaymentFilters(searchParams);
  if (!filters.createdFrom || !filters.createdTo)
    throw new Error("Choose a start and end date to export payments.");
  const user = await getCurrentUser();
  if (!user) throw new Error("You must be signed in to export payments.");
  const tenant = await ensureTenantForUser(user);
  if (!tenant) throw new Error("Tenant profile is missing.");
  const tenantId = getCurrentTenantId(user);
  const conditions = [
    eq(payments.tenantId, tenantId),
    eq(customers.tenantId, tenantId),
  ];
  const from = parseDateStart(filters.createdFrom);
  const to = parseDateEnd(filters.createdTo);
  if (!from || !to) throw new Error("Choose a valid date range.");
  conditions.push(gte(payments.createdAt, from), lte(payments.createdAt, to));
  const min = parseAmount(filters.minAmount);
  const max = parseAmount(filters.maxAmount);
  if (filters.status !== "all")
    conditions.push(eq(payments.status, filters.status));
  if (filters.method !== "all")
    conditions.push(eq(payments.method, filters.method));
  if (min) conditions.push(gte(payments.amount, min));
  if (max) conditions.push(lte(payments.amount, max));
  if (filters.q) conditions.push(ilike(customers.name, `%${filters.q}%`));
  return db
    .select({
      amount: payments.amount,
      createdAt: payments.createdAt,
      customerName: customers.name,
      customerPhone: customers.phone,
      method: payments.method,
      paidAt: payments.paidAt,
      provider: payments.provider,
      providerPaymentId: payments.providerPaymentId,
      status: payments.status,
      upiRef: payments.upiRef,
      notes: payments.notes,
    })
    .from(payments)
    .innerJoin(customers, eq(payments.customerId, customers.id))
    .where(and(...conditions))
    .orderBy(desc(payments.createdAt));
}

export async function getTenantPayment(
  paymentId: string,
): Promise<PaymentDetail> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return null;
  }

  const tenantId = getCurrentTenantId(user);
  const [payment] = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      createdAt: payments.createdAt,
      customerId: payments.customerId,
      method: payments.method,
      notes: payments.notes,
      paidAt: payments.paidAt,
      provider: payments.provider,
      providerPaymentId: payments.providerPaymentId,
      customerName: customers.name,
      customerPhone: customers.phone,
      customerWhatsappPhone: customers.whatsappPhone,
      status: payments.status,
      upiRef: payments.upiRef,
    })
    .from(payments)
    .innerJoin(
      customers,
      and(
        eq(payments.customerId, customers.id),
        eq(customers.tenantId, tenantId),
      ),
    )
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, paymentId)))
    .limit(1);

  if (!payment) {
    return null;
  }

  const [allocationRows, customerRows, orderRows, chargeRows] =
    await Promise.all([
      db
        .select({
          id: paymentAllocations.id,
          amount: paymentAllocations.amount,
          orderId: paymentAllocations.orderId,
          subscriptionChargeId: paymentAllocations.subscriptionChargeId,
        })
        .from(paymentAllocations)
        .where(
          and(
            eq(paymentAllocations.tenantId, tenantId),
            eq(paymentAllocations.paymentId, payment.id),
          ),
        )
        .orderBy(desc(paymentAllocations.createdAt)),
      db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
        })
        .from(customers)
        .where(eq(customers.tenantId, tenantId))
        .orderBy(asc(customers.name)),
      db
        .select({
          id: orders.id,
          orderNumber: orders.orderNumber,
          paymentStatus: orders.paymentStatus,
          totalAmount: orders.totalAmount,
        })
        .from(orders)
        .where(
          and(
            eq(orders.tenantId, tenantId),
            eq(orders.customerId, payment.customerId),
          ),
        )
        .orderBy(desc(orders.createdAt)),
      db
        .select({
          id: subscriptionCharges.id,
          amount: subscriptionCharges.amount,
          periodEndDate: subscriptionCharges.periodEndDate,
          periodStartDate: subscriptionCharges.periodStartDate,
          status: subscriptionCharges.status,
          subscriptionId: subscriptionCharges.subscriptionId,
          subscriptionNumber: subscriptions.subscriptionNumber,
        })
        .from(subscriptionCharges)
        .innerJoin(
          subscriptions,
          and(
            eq(subscriptions.tenantId, tenantId),
            eq(subscriptions.id, subscriptionCharges.subscriptionId),
          ),
        )
        .where(
          and(
            eq(subscriptionCharges.tenantId, tenantId),
            eq(subscriptionCharges.customerId, payment.customerId),
          ),
        )
        .orderBy(desc(subscriptionCharges.periodStartDate)),
    ]);
  const allOrderIds = orderRows.map((order) => order.id);
  const allChargeIds = chargeRows.map((charge) => charge.id);
  const [orderAllocationRows, chargeAllocationRows] = await Promise.all([
    allOrderIds.length === 0
      ? []
      : db
          .select({
            amount: paymentAllocations.amount,
            orderId: paymentAllocations.orderId,
          })
          .from(paymentAllocations)
          .where(
            and(
              eq(paymentAllocations.tenantId, tenantId),
              inArray(paymentAllocations.orderId, allOrderIds),
            ),
          ),
    allChargeIds.length === 0
      ? []
      : db
          .select({
            amount: paymentAllocations.amount,
            subscriptionChargeId: paymentAllocations.subscriptionChargeId,
          })
          .from(paymentAllocations)
          .where(
            and(
              eq(paymentAllocations.tenantId, tenantId),
              inArray(paymentAllocations.subscriptionChargeId, allChargeIds),
            ),
          ),
  ]);
  const allocatedByOrder = new Map<string, number>();
  const allocatedByCharge = new Map<string, number>();

  for (const allocation of orderAllocationRows) {
    if (allocation.orderId) {
      allocatedByOrder.set(
        allocation.orderId,
        (allocatedByOrder.get(allocation.orderId) ?? 0) +
          Number(allocation.amount),
      );
    }
  }

  for (const allocation of chargeAllocationRows) {
    if (allocation.subscriptionChargeId) {
      allocatedByCharge.set(
        allocation.subscriptionChargeId,
        (allocatedByCharge.get(allocation.subscriptionChargeId) ?? 0) +
          Number(allocation.amount),
      );
    }
  }

  const allocatedAmount = allocationRows.reduce(
    (sum, allocation) => sum + Number(allocation.amount),
    0,
  );
  const orderById = new Map(orderRows.map((order) => [order.id, order]));
  const chargeById = new Map(chargeRows.map((charge) => [charge.id, charge]));

  return {
    id: payment.id,
    amount: payment.amount,
    createdAt: payment.createdAt,
    customerId: payment.customerId,
    method: payment.method,
    notes: payment.notes,
    paidAt: payment.paidAt,
    provider: payment.provider,
    providerPaymentId: payment.providerPaymentId,
    status: payment.status,
    upiRef: payment.upiRef,
    allocatedAmount: allocatedAmount.toFixed(2),
    unallocatedAmount: (Number(payment.amount) - allocatedAmount).toFixed(2),
    customer: {
      id: payment.customerId,
      name: payment.customerName,
      phone: payment.customerPhone,
      whatsappPhone: payment.customerWhatsappPhone,
    },
    customerOptions: customerRows.map((customer) => ({
      id: customer.id,
      label: customer.name,
      phone: customer.phone,
    })),
    allocations: allocationRows.map((allocation) => {
      if (allocation.orderId) {
        const order = orderById.get(allocation.orderId);

        return {
          id: allocation.id,
          amount: allocation.amount,
          orderId: allocation.orderId,
          subscriptionChargeId: null,
          targetAmount: order?.totalAmount ?? "0.00",
          targetLabel: order?.orderNumber ?? "Order",
          targetStatus: order?.paymentStatus ?? "unpaid",
          targetType: "order" as const,
          subscriptionId: null,
        };
      }

      const charge = allocation.subscriptionChargeId
        ? chargeById.get(allocation.subscriptionChargeId)
        : null;

      return {
        id: allocation.id,
        amount: allocation.amount,
        orderId: null,
        subscriptionChargeId: allocation.subscriptionChargeId,
        targetAmount: charge?.amount ?? "0.00",
        targetLabel: charge
          ? `${charge.subscriptionNumber} ${charge.periodStartDate} to ${charge.periodEndDate}`
          : "Subscription charge",
        targetStatus: charge?.status ?? "unpaid",
        targetType: "subscriptionCharge" as const,
        subscriptionId: charge?.subscriptionId ?? null,
      };
    }),
    availableOrders: orderRows
      .map((order) => ({
        ...order,
        remainingAmount: (
          Number(order.totalAmount) - (allocatedByOrder.get(order.id) ?? 0)
        ).toFixed(2),
      }))
      .filter((order) => Number(order.remainingAmount) > 0),
    availableSubscriptionCharges: chargeRows
      .map((charge) => ({
        ...charge,
        remainingAmount: (
          Number(charge.amount) - (allocatedByCharge.get(charge.id) ?? 0)
        ).toFixed(2),
      }))
      .filter((charge) => Number(charge.remainingAmount) > 0),
  };
}
