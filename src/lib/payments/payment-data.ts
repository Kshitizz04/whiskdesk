import "server-only";

import { and, asc, count, desc, eq, gte, ilike, lte } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { customers, db, payments } from "@/lib/db";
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
      pageCount: number;
      payments: PaymentListRow[];
      total: number;
    }
  | {
      status: "missing_tenant" | "unauthenticated";
      customers: [];
      filters: PaymentListFilters;
      pageCount: 0;
      payments: [];
      total: 0;
    };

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

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveInt(value: string | string[] | undefined, fallback: number) {
  const parsed = Number(firstParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseEnum<T extends string>(
  value: string | string[] | undefined,
  options: readonly { value: T }[],
  fallback: T | "all",
) {
  const rawValue = firstParam(value);
  return options.some((option) => option.value === rawValue) ? (rawValue as T) : fallback;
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
    method: parseEnum(firstParam(searchParams.method), paymentMethodOptions, "all"),
    minAmount: firstParam(searchParams.minAmount)?.trim() ?? "",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize), 50),
    q: firstParam(searchParams.q)?.trim() ?? "",
    status: parseEnum(firstParam(searchParams.status), paymentStatusOptions, "all"),
  };
}

export async function getPaymentManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<PaymentManagementData> {
  const filters = parsePaymentFilters(searchParams);
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", customers: [], filters, pageCount: 0, payments: [], total: 0 };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", customers: [], filters, pageCount: 0, payments: [], total: 0 };
  }

  const tenantId = getCurrentTenantId(user);
  const minAmount = parseAmount(filters.minAmount);
  const maxAmount = parseAmount(filters.maxAmount);
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  const conditions = [eq(payments.tenantId, tenantId), eq(customers.tenantId, tenantId)];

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
  const [countRows, customerRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(payments)
      .innerJoin(customers, eq(payments.customerId, customers.id))
      .where(whereClause),
    db
      .select({ id: customers.id, name: customers.name, phone: customers.phone })
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .orderBy(asc(customers.name)),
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

  return {
    status: "authenticated",
    customers: customerRows.map((customer) => ({
      id: customer.id,
      label: customer.name,
      phone: customer.phone,
    })),
    filters: { ...filters, page },
    pageCount,
    payments: paymentRows,
    total: totalRows,
  };
}

export async function getTenantPayment(paymentId: string) {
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
      customerName: customers.name,
      status: payments.status,
    })
    .from(payments)
    .innerJoin(customers, and(eq(payments.customerId, customers.id), eq(customers.tenantId, tenantId)))
    .where(and(eq(payments.tenantId, tenantId), eq(payments.id, paymentId)))
    .limit(1);

  return payment ?? null;
}
