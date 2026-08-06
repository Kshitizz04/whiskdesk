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
  or,
  sql,
} from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  orders,
  paymentAllocations,
  payments,
  subscriptionCharges,
  subscriptions,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type CustomerListFilters = {
  city: string;
  createdFrom: string;
  createdTo: string;
  hasAddress: boolean;
  newThisMonth: boolean;
  owesPayment: boolean;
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
  orderCount: number;
  totalSpent: string;
  billingStatus: "unpaid" | "partial" | "paid" | "refunded" | null;
  lastOrderAt: Date | null;
};

export type CustomerListMetrics = {
  newThisMonth: number;
  unpaidCustomers: number;
};

export type CustomerManagementData =
  | {
      status: "authenticated";
      cityOptions: string[];
      customers: CustomerListRow[];
      filters: CustomerListFilters;
      metrics: CustomerListMetrics;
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
      metrics: CustomerListMetrics;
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
    createdAt: Date;
    fulfillmentMode: string;
    orderNumber: string;
    paymentStatus: string;
    placedAt: Date;
    scheduledDate: string;
    source: string;
    status: string;
    totalAmount: string;
  }[];
  subscriptions: {
    id: string;
    billingCycle: string;
    createdAt: Date;
    subscriptionNumber: string;
    status: string;
    startDate: string;
    endDate: string;
    priceMode: string;
    totalAmount: string;
  }[];
};

export type CustomerStats = {
  averageOrderValue: number;
  activeSubscriptions: number;
  completedOrders: number;
  lastOrderDate: string | null;
  lastPaymentAt: string | null;
  orderCount: number;
  orderOutstandingAmount: number;
  orderPaidCount: number;
  orderPendingCount: number;
  orderUnpaidOrPartialCount: number;
  paymentCount: number;
  subscriptionBilledAmount: number;
  subscriptionCount: number;
  subscriptionOutstandingAmount: number;
  subscriptionPaidCharges: number;
  subscriptionTotalAmount: number;
  totalAllocatedAmount: number;
  totalOrderAmount: number;
  totalPaidAmount: number;
  totalPaymentAmount: number;
  totalUnallocatedAmount: number;
};

const defaultFilters: CustomerListFilters = {
  city: "",
  createdFrom: "",
  createdTo: "",
  hasAddress: false,
  newThisMonth: false,
  owesPayment: false,
  page: 1,
  pageSize: 10,
  q: "",
  state: "",
  tags: [],
};

const emptyMetrics: CustomerListMetrics = {
  newThisMonth: 0,
  unpaidCustomers: 0,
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

function parseDateStart(value: string) {
  const date = value ? new Date(`${value}T00:00:00.000Z`) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function parseDateEnd(value: string) {
  const date = value ? new Date(`${value}T23:59:59.999Z`) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function monthStart() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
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
    createdFrom: firstParam(searchParams.createdFrom)?.trim() ?? "",
    createdTo: firstParam(searchParams.createdTo)?.trim() ?? "",
    hasAddress: firstParam(searchParams.hasAddress) === "true",
    newThisMonth: firstParam(searchParams.newThisMonth) === "true",
    owesPayment: firstParam(searchParams.owesPayment) === "true",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(
      parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize),
      50,
    ),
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
      metrics: emptyMetrics,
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
      metrics: emptyMetrics,
      pageCount: 0,
      stateOptions: [],
      tagOptions: [],
      total: 0,
    };
  }

  const tenantId = getCurrentTenantId(user);
  const conditions = [eq(customers.tenantId, tenantId)];
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);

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

  if (filters.hasAddress) {
    conditions.push(addressExistsSql(tenantId, "", ""));
  }

  if (filters.newThisMonth) {
    conditions.push(gte(customers.createdAt, monthStart()));
  }

  if (filters.owesPayment) {
    conditions.push(
      inArray(
        customers.id,
        db
          .select({ customerId: orders.customerId })
          .from(orders)
          .where(
            and(
              eq(orders.tenantId, tenantId),
              or(
                eq(orders.paymentStatus, "unpaid"),
                eq(orders.paymentStatus, "partial"),
              )!,
            ),
          ),
      ),
    );
  }

  if (createdFrom) conditions.push(gte(customers.createdAt, createdFrom));
  if (createdTo) conditions.push(lte(customers.createdAt, createdTo));

  const whereClause = and(...conditions);
  const [countRows, tagRows, cityRows, stateRows, metricRows, unpaidRows] =
    await Promise.all([
      db.select({ total: count() }).from(customers).where(whereClause),
      db
        .select({ tags: customers.tags })
        .from(customers)
        .where(eq(customers.tenantId, tenantId))
        .orderBy(asc(customers.name)),
      db
        .selectDistinct({ city: customerAddresses.city })
        .from(customerAddresses)
        .where(
          and(
            eq(customerAddresses.tenantId, tenantId),
            sql`${customerAddresses.city} is not null`,
          ),
        )
        .orderBy(asc(customerAddresses.city)),
      db
        .selectDistinct({ state: customerAddresses.state })
        .from(customerAddresses)
        .where(
          and(
            eq(customerAddresses.tenantId, tenantId),
            sql`${customerAddresses.state} is not null`,
          ),
        )
        .orderBy(asc(customerAddresses.state)),
      db
        .select({ createdAt: customers.createdAt })
        .from(customers)
        .where(eq(customers.tenantId, tenantId)),
      db
        .selectDistinct({ customerId: orders.customerId })
        .from(orders)
        .where(
          and(
            eq(orders.tenantId, tenantId),
            or(
              eq(orders.paymentStatus, "unpaid"),
              eq(orders.paymentStatus, "partial"),
            )!,
          ),
        ),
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
          .where(
            and(
              eq(customerAddresses.tenantId, tenantId),
              inArray(customerAddresses.customerId, customerIds),
            ),
          )
          .orderBy(
            desc(customerAddresses.isDefault),
            asc(customerAddresses.label),
            asc(customerAddresses.createdAt),
          )
      : [];
  const orderRows =
    customerIds.length > 0
      ? await db
          .select({
            customerId: orders.customerId,
            createdAt: orders.createdAt,
            paymentStatus: orders.paymentStatus,
            totalAmount: orders.totalAmount,
          })
          .from(orders)
          .where(
            and(
              eq(orders.tenantId, tenantId),
              inArray(orders.customerId, customerIds),
            ),
          )
          .orderBy(desc(orders.createdAt))
      : [];

  const primaryAddressByCustomer = new Map<string, CustomerListAddress>();
  const orderStatsByCustomer = new Map<
    string,
    {
      count: number;
      total: number;
      paymentStatus: CustomerListRow["billingStatus"];
      lastOrderAt: Date | null;
    }
  >();

  for (const order of orderRows) {
    const current = orderStatsByCustomer.get(order.customerId) ?? {
      count: 0,
      total: 0,
      paymentStatus: null,
      lastOrderAt: null,
    };
    current.count += 1;
    current.total += Number(order.totalAmount);
    if (!current.paymentStatus) current.paymentStatus = order.paymentStatus;
    if (!current.lastOrderAt || order.createdAt > current.lastOrderAt)
      current.lastOrderAt = order.createdAt;
    orderStatsByCustomer.set(order.customerId, current);
  }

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
    cityOptions: cityRows
      .map((row) => row.city)
      .filter((city): city is string => Boolean(city)),
    customers: customerRows.map((customer) => ({
      id: customer.id,
      createdAt: customer.createdAt,
      name: customer.name,
      notes: customer.notes,
      phone: customer.phone,
      tags: customer.tags ?? [],
      whatsappPhone: customer.whatsappPhone,
      primaryAddress: primaryAddressByCustomer.get(customer.id) ?? null,
      orderCount: orderStatsByCustomer.get(customer.id)?.count ?? 0,
      totalSpent: String(orderStatsByCustomer.get(customer.id)?.total ?? 0),
      billingStatus:
        orderStatsByCustomer.get(customer.id)?.paymentStatus ?? null,
      lastOrderAt: orderStatsByCustomer.get(customer.id)?.lastOrderAt ?? null,
    })),
    filters: { ...filters, page },
    metrics: {
      newThisMonth: metricRows.filter((row) => row.createdAt >= monthStart())
        .length,
      unpaidCustomers: unpaidRows.length,
    },
    pageCount,
    stateOptions: stateRows
      .map((row) => row.state)
      .filter((state): state is string => Boolean(state)),
    tagOptions: Array.from(tagSet.values()).sort((left, right) =>
      left.localeCompare(right),
    ),
    total: totalRows,
  };
}

export async function getCustomerExportData(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const filters = parseCustomerFilters(searchParams);
  if (!filters.createdFrom || !filters.createdTo) {
    throw new Error("Choose a start and end date to export customers.");
  }

  const user = await getCurrentUser();
  if (!user) throw new Error("You must be signed in to export customers.");
  const tenant = await ensureTenantForUser(user);
  if (!tenant) throw new Error("Tenant profile is missing.");
  const tenantId = getCurrentTenantId(user);
  const conditions = [eq(customers.tenantId, tenantId)];
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  if (!createdFrom || !createdTo) throw new Error("Choose a valid date range.");
  conditions.push(
    gte(customers.createdAt, createdFrom),
    lte(customers.createdAt, createdTo),
  );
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
  if (filters.tags.length)
    conditions.push(sql`${customers.tags} ?| ${textArraySql(filters.tags)}`);
  if (filters.city || filters.state || filters.hasAddress)
    conditions.push(addressExistsSql(tenantId, filters.city, filters.state));
  if (filters.newThisMonth)
    conditions.push(gte(customers.createdAt, monthStart()));
  if (filters.owesPayment) {
    conditions.push(
      inArray(
        customers.id,
        db
          .select({ customerId: orders.customerId })
          .from(orders)
          .where(
            and(
              eq(orders.tenantId, tenantId),
              or(
                eq(orders.paymentStatus, "unpaid"),
                eq(orders.paymentStatus, "partial"),
              )!,
            ),
          ),
      ),
    );
  }

  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      whatsappPhone: customers.whatsappPhone,
      tags: customers.tags,
      createdAt: customers.createdAt,
    })
    .from(customers)
    .where(and(...conditions))
    .orderBy(desc(customers.createdAt));
  const ids = rows.map((row) => row.id);
  const [addresses, customerOrders] = ids.length
    ? await Promise.all([
        db
          .select({
            customerId: customerAddresses.customerId,
            label: customerAddresses.label,
            line1: customerAddresses.line1,
            city: customerAddresses.city,
            state: customerAddresses.state,
            isDefault: customerAddresses.isDefault,
          })
          .from(customerAddresses)
          .where(
            and(
              eq(customerAddresses.tenantId, tenantId),
              inArray(customerAddresses.customerId, ids),
            ),
          )
          .orderBy(
            desc(customerAddresses.isDefault),
            asc(customerAddresses.createdAt),
          ),
        db
          .select({
            customerId: orders.customerId,
            createdAt: orders.createdAt,
            totalAmount: orders.totalAmount,
          })
          .from(orders)
          .where(
            and(eq(orders.tenantId, tenantId), inArray(orders.customerId, ids)),
          )
          .orderBy(desc(orders.createdAt)),
      ])
    : ([[], []] as const);
  const addressByCustomer = new Map<string, (typeof addresses)[number]>();
  for (const address of addresses)
    if (!addressByCustomer.has(address.customerId))
      addressByCustomer.set(address.customerId, address);
  const orderStats = new Map<
    string,
    { count: number; total: number; lastOrderAt: Date | null }
  >();
  for (const order of customerOrders) {
    const stat = orderStats.get(order.customerId) ?? {
      count: 0,
      total: 0,
      lastOrderAt: null,
    };
    stat.count += 1;
    stat.total += Number(order.totalAmount);
    if (!stat.lastOrderAt || order.createdAt > stat.lastOrderAt)
      stat.lastOrderAt = order.createdAt;
    orderStats.set(order.customerId, stat);
  }
  return rows.map((row) => ({
    ...row,
    address: addressByCustomer.get(row.id) ?? null,
    orderCount: orderStats.get(row.id)?.count ?? 0,
    totalSpent: String(orderStats.get(row.id)?.total ?? 0),
    lastOrderAt: orderStats.get(row.id)?.lastOrderAt ?? null,
  }));
}

export async function getTenantCustomer(
  customerId: string,
): Promise<CustomerDetail | null> {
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
    .where(
      and(
        eq(customerAddresses.tenantId, tenantId),
        eq(customerAddresses.customerId, customer.id),
      ),
    )
    .orderBy(
      desc(customerAddresses.isDefault),
      asc(customerAddresses.label),
      asc(customerAddresses.createdAt),
    );
  const [orderRows, subscriptionRows] = await Promise.all([
    db
      .select({
        id: orders.id,
        createdAt: orders.createdAt,
        fulfillmentMode: orders.fulfillmentMode,
        orderNumber: orders.orderNumber,
        paymentStatus: orders.paymentStatus,
        placedAt: orders.placedAt,
        scheduledDate: orders.scheduledDate,
        source: orders.source,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(
        and(eq(orders.tenantId, tenantId), eq(orders.customerId, customer.id)),
      )
      .orderBy(desc(orders.createdAt)),
    db
      .select({
        id: subscriptions.id,
        billingCycle: subscriptions.billingCycle,
        createdAt: subscriptions.createdAt,
        endDate: subscriptions.endDate,
        priceMode: subscriptions.priceMode,
        startDate: subscriptions.startDate,
        subscriptionNumber: subscriptions.subscriptionNumber,
        status: subscriptions.status,
        totalAmount: subscriptions.totalAmount,
      })
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.tenantId, tenantId),
          eq(subscriptions.customerId, customer.id),
        ),
      )
      .orderBy(desc(subscriptions.createdAt)),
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
    subscriptions: subscriptionRows,
  };
}

function numberFrom(value: string | number | null | undefined) {
  return Number(value ?? 0) || 0;
}

export async function getTenantCustomerStats(
  customerId: string,
): Promise<CustomerStats | null> {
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
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.tenantId, tenantId), eq(customers.id, customerId)))
    .limit(1);

  if (!customer) {
    return null;
  }

  const [orderRows, subscriptionRows, chargeRows, paymentRows] =
    await Promise.all([
      db
        .select({
          createdAt: orders.createdAt,
          paymentStatus: orders.paymentStatus,
          scheduledDate: orders.scheduledDate,
          status: orders.status,
          totalAmount: orders.totalAmount,
        })
        .from(orders)
        .where(
          and(
            eq(orders.tenantId, tenantId),
            eq(orders.customerId, customer.id),
          ),
        )
        .orderBy(desc(orders.createdAt)),
      db
        .select({
          status: subscriptions.status,
          totalAmount: subscriptions.totalAmount,
        })
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.tenantId, tenantId),
            eq(subscriptions.customerId, customer.id),
          ),
        ),
      db
        .select({
          amount: subscriptionCharges.amount,
          id: subscriptionCharges.id,
          status: subscriptionCharges.status,
        })
        .from(subscriptionCharges)
        .where(
          and(
            eq(subscriptionCharges.tenantId, tenantId),
            eq(subscriptionCharges.customerId, customer.id),
          ),
        ),
      db
        .select({
          amount: payments.amount,
          id: payments.id,
          paidAt: payments.paidAt,
          status: payments.status,
        })
        .from(payments)
        .where(
          and(
            eq(payments.tenantId, tenantId),
            eq(payments.customerId, customer.id),
          ),
        )
        .orderBy(desc(payments.paidAt), desc(payments.createdAt)),
    ]);

  const paymentIds = paymentRows.map((payment) => payment.id);
  const allocationRows =
    paymentIds.length > 0
      ? await db
          .select({
            amount: paymentAllocations.amount,
            orderId: paymentAllocations.orderId,
            paymentId: paymentAllocations.paymentId,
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

  const totalOrderAmount = orderRows.reduce(
    (sum, order) => sum + numberFrom(order.totalAmount),
    0,
  );
  const totalSubscriptionAmount = subscriptionRows.reduce(
    (sum, subscription) => sum + numberFrom(subscription.totalAmount),
    0,
  );
  const subscriptionBilledAmount = chargeRows
    .filter((charge) => charge.status !== "cancelled")
    .reduce((sum, charge) => sum + numberFrom(charge.amount), 0);
  const totalPaymentAmount = paymentRows.reduce(
    (sum, payment) => sum + numberFrom(payment.amount),
    0,
  );
  const totalPaidAmount = paymentRows
    .filter((payment) => payment.status === "successful")
    .reduce((sum, payment) => sum + numberFrom(payment.amount), 0);
  const totalAllocatedAmount = allocationRows.reduce(
    (sum, allocation) => sum + numberFrom(allocation.amount),
    0,
  );
  const orderAllocatedAmount = allocationRows
    .filter((allocation) => allocation.orderId)
    .reduce((sum, allocation) => sum + numberFrom(allocation.amount), 0);
  const subscriptionAllocatedAmount = allocationRows
    .filter((allocation) => allocation.subscriptionChargeId)
    .reduce((sum, allocation) => sum + numberFrom(allocation.amount), 0);
  const lastPaymentAt = paymentRows.reduce<Date | null>((latest, payment) => {
    if (!payment.paidAt) {
      return latest;
    }

    return !latest || payment.paidAt > latest ? payment.paidAt : latest;
  }, null);

  return {
    activeSubscriptions: subscriptionRows.filter(
      (subscription) => subscription.status === "active",
    ).length,
    averageOrderValue:
      orderRows.length > 0 ? totalOrderAmount / orderRows.length : 0,
    completedOrders: orderRows.filter((order) => order.status === "delivered")
      .length,
    lastOrderDate: orderRows[0]?.scheduledDate ?? null,
    lastPaymentAt: lastPaymentAt?.toISOString() ?? null,
    orderCount: orderRows.length,
    orderOutstandingAmount: Math.max(
      0,
      totalOrderAmount - orderAllocatedAmount,
    ),
    orderPaidCount: orderRows.filter((order) => order.paymentStatus === "paid")
      .length,
    orderPendingCount: orderRows.filter(
      (order) => order.status !== "delivered" && order.status !== "cancelled",
    ).length,
    orderUnpaidOrPartialCount: orderRows.filter(
      (order) =>
        order.paymentStatus === "unpaid" || order.paymentStatus === "partial",
    ).length,
    paymentCount: paymentRows.length,
    subscriptionBilledAmount,
    subscriptionCount: subscriptionRows.length,
    subscriptionOutstandingAmount: Math.max(
      0,
      subscriptionBilledAmount - subscriptionAllocatedAmount,
    ),
    subscriptionPaidCharges: chargeRows.filter(
      (charge) => charge.status === "paid",
    ).length,
    subscriptionTotalAmount: totalSubscriptionAmount,
    totalAllocatedAmount,
    totalOrderAmount,
    totalPaidAmount,
    totalPaymentAmount,
    totalUnallocatedAmount: Math.max(
      0,
      totalPaymentAmount - totalAllocatedAmount,
    ),
  };
}
