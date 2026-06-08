import "server-only";

import { and, asc, count, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { customerAddresses, customers, db, orders, payments, subscriptionCharges, subscriptions } from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type CustomerListFilters = {
  city: string;
  page: number;
  pageSize: number;
  q: string;
  state: string;
  tags: string[];
};

export type CustomerListAddress = {
  id: string;
  city: string | null;
  isDefault: boolean;
  label: string;
  line1: string;
  line2: string | null;
  pincode: string | null;
  state: string | null;
};

export type CustomerListRow = {
  id: string;
  createdAt: Date;
  name: string;
  notes: string | null;
  phone: string;
  tags: string[];
  whatsappPhone: string | null;
  primaryAddress: CustomerListAddress | null;
};

export type CustomerManagementData =
  | {
      status: "authenticated";
      cityOptions: string[];
      customers: CustomerListRow[];
      filters: CustomerListFilters;
      pageCount: number;
      stateOptions: string[];
      tagOptions: string[];
      total: number;
    }
  | {
      status: "missing_tenant" | "unauthenticated";
      cityOptions: [];
      customers: [];
      filters: CustomerListFilters;
      pageCount: 0;
      stateOptions: [];
      tagOptions: [];
      total: 0;
    };

export type CustomerDetailAddress = {
  id: string;
  city: string | null;
  deliveryInstructions: string | null;
  isDefault: boolean;
  label: string;
  landmark: string | null;
  line1: string;
  line2: string | null;
  phone: string | null;
  pincode: string | null;
  recipientName: string | null;
  state: string | null;
};

export type CustomerDetail = {
  id: string;
  createdAt: Date;
  name: string;
  notes: string | null;
  phone: string;
  phoneNormalized: string;
  tags: string[];
  updatedAt: Date;
  whatsappPhone: string | null;
  addresses: CustomerDetailAddress[];
  orders: {
    id: string;
    orderNumber: string;
    paymentStatus: string;
    scheduledDate: string;
    status: string;
    totalAmount: string;
  }[];
  payments: {
    id: string;
    amount: string;
    method: string;
    paidAt: Date | null;
    status: string;
  }[];
  subscriptions: {
    id: string;
    subscriptionNumber: string;
    status: string;
    startDate: string;
    endDate: string;
    totalAmount: string;
  }[];
  subscriptionCharges: {
    id: string;
    amount: string;
    periodStartDate: string;
    periodEndDate: string;
    status: string;
    subscriptionId: string;
    subscriptionNumber: string;
  }[];
};

const defaultFilters: CustomerListFilters = {
  city: "",
  page: 1,
  pageSize: 10,
  q: "",
  state: "",
  tags: [],
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parsePositiveInt(value: string | string[] | undefined, fallback: number) {
  const parsed = Number(firstParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseTags(value: string | string[] | undefined) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const item of values) {
    for (const rawTag of item.split(",")) {
      const tag = rawTag.trim();
      const key = tag.toLocaleLowerCase();

      if (tag && !seen.has(key)) {
        seen.add(key);
        tags.push(tag);
      }
    }
  }

  return tags;
}

function textArraySql(values: string[]) {
  return sql`array[${sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  )}]::text[]`;
}

function addressExistsSql(tenantId: string, city: string, state: string) {
  const conditions = [
    sql`${customerAddresses.tenantId} = ${tenantId}`,
    sql`${customerAddresses.customerId} = ${customers.id}`,
  ];

  if (city) {
    conditions.push(sql`lower(${customerAddresses.city}) = lower(${city})`);
  }

  if (state) {
    conditions.push(sql`lower(${customerAddresses.state}) = lower(${state})`);
  }

  return sql`exists (select 1 from ${customerAddresses} where ${sql.join(conditions, sql` and `)})`;
}

export function parseCustomerFilters(
  searchParams: Record<string, string | string[] | undefined>,
): CustomerListFilters {
  return {
    city: firstParam(searchParams.city)?.trim() ?? "",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize), 50),
    q: firstParam(searchParams.q)?.trim() ?? "",
    state: firstParam(searchParams.state)?.trim() ?? "",
    tags: parseTags(searchParams.tags),
  };
}

export async function getCustomerManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<CustomerManagementData> {
  const filters = parseCustomerFilters(searchParams);
  const user = await getCurrentUser();

  if (!user) {
    return {
      status: "unauthenticated",
      cityOptions: [],
      customers: [],
      filters,
      pageCount: 0,
      stateOptions: [],
      tagOptions: [],
      total: 0,
    };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return {
      status: "missing_tenant",
      cityOptions: [],
      customers: [],
      filters,
      pageCount: 0,
      stateOptions: [],
      tagOptions: [],
      total: 0,
    };
  }

  const tenantId = getCurrentTenantId(user);
  const conditions = [eq(customers.tenantId, tenantId)];

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(customers.name, pattern),
        ilike(customers.phone, pattern),
        ilike(customers.phoneNormalized, pattern),
      )!,
    );
  }

  if (filters.tags.length > 0) {
    conditions.push(sql`${customers.tags} ?| ${textArraySql(filters.tags)}`);
  }

  if (filters.city || filters.state) {
    conditions.push(addressExistsSql(tenantId, filters.city, filters.state));
  }

  const whereClause = and(...conditions);
  const [countRows, tagRows, cityRows, stateRows] = await Promise.all([
    db.select({ total: count() }).from(customers).where(whereClause),
    db
      .select({ tags: customers.tags })
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .orderBy(asc(customers.name)),
    db
      .selectDistinct({ city: customerAddresses.city })
      .from(customerAddresses)
      .where(and(eq(customerAddresses.tenantId, tenantId), sql`${customerAddresses.city} is not null`))
      .orderBy(asc(customerAddresses.city)),
    db
      .selectDistinct({ state: customerAddresses.state })
      .from(customerAddresses)
      .where(and(eq(customerAddresses.tenantId, tenantId), sql`${customerAddresses.state} is not null`))
      .orderBy(asc(customerAddresses.state)),
  ]);
  const totalRows = Number(countRows[0]?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(totalRows / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const offset = (page - 1) * filters.pageSize;

  const customerRows = await db
    .select({
      id: customers.id,
      createdAt: customers.createdAt,
      name: customers.name,
      notes: customers.notes,
      phone: customers.phone,
      tags: customers.tags,
      whatsappPhone: customers.whatsappPhone,
    })
    .from(customers)
    .where(whereClause)
    .orderBy(desc(customers.createdAt))
    .limit(filters.pageSize)
    .offset(offset);

  const customerIds = customerRows.map((customer) => customer.id);
  const addressRows =
    customerIds.length > 0
      ? await db
          .select({
            id: customerAddresses.id,
            city: customerAddresses.city,
            customerId: customerAddresses.customerId,
            isDefault: customerAddresses.isDefault,
            label: customerAddresses.label,
            line1: customerAddresses.line1,
            line2: customerAddresses.line2,
            pincode: customerAddresses.pincode,
            state: customerAddresses.state,
          })
          .from(customerAddresses)
          .where(and(eq(customerAddresses.tenantId, tenantId), inArray(customerAddresses.customerId, customerIds)))
          .orderBy(desc(customerAddresses.isDefault), asc(customerAddresses.label), asc(customerAddresses.createdAt))
      : [];

  const primaryAddressByCustomer = new Map<string, CustomerListAddress>();

  for (const address of addressRows) {
    if (!primaryAddressByCustomer.has(address.customerId)) {
      primaryAddressByCustomer.set(address.customerId, {
        id: address.id,
        city: address.city,
        isDefault: address.isDefault,
        label: address.label,
        line1: address.line1,
        line2: address.line2,
        pincode: address.pincode,
        state: address.state,
      });
    }
  }

  const tagSet = new Map<string, string>();

  for (const row of tagRows) {
    for (const tag of row.tags ?? []) {
      const trimmed = tag.trim();
      const key = trimmed.toLocaleLowerCase();

      if (trimmed && !tagSet.has(key)) {
        tagSet.set(key, trimmed);
      }
    }
  }

  return {
    status: "authenticated",
    cityOptions: cityRows.map((row) => row.city).filter((city): city is string => Boolean(city)),
    customers: customerRows.map((customer) => ({
      id: customer.id,
      createdAt: customer.createdAt,
      name: customer.name,
      notes: customer.notes,
      phone: customer.phone,
      tags: customer.tags ?? [],
      whatsappPhone: customer.whatsappPhone,
      primaryAddress: primaryAddressByCustomer.get(customer.id) ?? null,
    })),
    filters: { ...filters, page },
    pageCount,
    stateOptions: stateRows.map((row) => row.state).filter((state): state is string => Boolean(state)),
    tagOptions: Array.from(tagSet.values()).sort((left, right) => left.localeCompare(right)),
    total: totalRows,
  };
}

export async function getTenantCustomer(customerId: string): Promise<CustomerDetail | null> {
  const user = await getCurrentUser();

  if (!user) {
    return null;
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return null;
  }

  const tenantId = getCurrentTenantId(user);
  const [customer] = await db
    .select({
      id: customers.id,
      createdAt: customers.createdAt,
      name: customers.name,
      notes: customers.notes,
      phone: customers.phone,
      phoneNormalized: customers.phoneNormalized,
      tags: customers.tags,
      updatedAt: customers.updatedAt,
      whatsappPhone: customers.whatsappPhone,
    })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    return null;
  }

  const addresses = await db
    .select({
      id: customerAddresses.id,
      city: customerAddresses.city,
      deliveryInstructions: customerAddresses.deliveryInstructions,
      isDefault: customerAddresses.isDefault,
      label: customerAddresses.label,
      landmark: customerAddresses.landmark,
      line1: customerAddresses.line1,
      line2: customerAddresses.line2,
      phone: customerAddresses.phone,
      pincode: customerAddresses.pincode,
      recipientName: customerAddresses.recipientName,
      state: customerAddresses.state,
    })
    .from(customerAddresses)
    .where(and(eq(customerAddresses.tenantId, tenantId), eq(customerAddresses.customerId, customer.id)))
    .orderBy(desc(customerAddresses.isDefault), asc(customerAddresses.label), asc(customerAddresses.createdAt));
  const [orderRows, paymentRows, subscriptionRows, chargeRows] = await Promise.all([
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        paymentStatus: orders.paymentStatus,
        scheduledDate: orders.scheduledDate,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(and(eq(orders.tenantId, tenantId), eq(orders.customerId, customer.id)))
      .orderBy(desc(orders.createdAt))
      .limit(12),
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        method: payments.method,
        paidAt: payments.paidAt,
        status: payments.status,
      })
      .from(payments)
      .where(and(eq(payments.tenantId, tenantId), eq(payments.customerId, customer.id)))
      .orderBy(desc(payments.createdAt))
      .limit(12),
    db
      .select({
        id: subscriptions.id,
        subscriptionNumber: subscriptions.subscriptionNumber,
        status: subscriptions.status,
        startDate: subscriptions.startDate,
        endDate: subscriptions.endDate,
        totalAmount: subscriptions.totalAmount,
      })
      .from(subscriptions)
      .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.customerId, customer.id)))
      .orderBy(desc(subscriptions.createdAt))
      .limit(12),
    db
      .select({
        id: subscriptionCharges.id,
        amount: subscriptionCharges.amount,
        periodStartDate: subscriptionCharges.periodStartDate,
        periodEndDate: subscriptionCharges.periodEndDate,
        status: subscriptionCharges.status,
        subscriptionId: subscriptionCharges.subscriptionId,
        subscriptionNumber: subscriptions.subscriptionNumber,
      })
      .from(subscriptionCharges)
      .innerJoin(subscriptions, and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.id, subscriptionCharges.subscriptionId)))
      .where(and(eq(subscriptionCharges.tenantId, tenantId), eq(subscriptionCharges.customerId, customer.id)))
      .orderBy(desc(subscriptionCharges.periodStartDate))
      .limit(12),
  ]);

  return {
    id: customer.id,
    addresses,
    createdAt: customer.createdAt,
    name: customer.name,
    notes: customer.notes,
    phone: customer.phone,
    phoneNormalized: customer.phoneNormalized,
    tags: customer.tags ?? [],
    updatedAt: customer.updatedAt,
    whatsappPhone: customer.whatsappPhone,
    orders: orderRows,
    payments: paymentRows,
    subscriptions: subscriptionRows,
    subscriptionCharges: chargeRows,
  };
}
