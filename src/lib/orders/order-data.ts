import "server-only";

import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  fulfillmentSlots,
  menuCategories,
  menuItems,
  menuItemVariants,
  orderItems,
  orders,
  paymentAllocations,
  payments,
  subscriptionCharges,
  subscriptions,
} from "@/lib/db";
import {
  fulfillmentModeOptions,
  orderPaymentStatusOptions,
  orderSourceOptions,
  orderStatusOptions,
  type FulfillmentMode,
  type OrderPaymentStatus,
  type OrderSource,
  type OrderStatus,
} from "@/lib/orders/order-options";
import { featurePolicies, isTenantFeaturePolicyEnabled } from "@/lib/features/tenant-features";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type OrderListFilters = {
  createdFrom: string;
  createdTo: string;
  fulfillmentMode: FulfillmentMode | "all";
  maxAmount: string;
  minAmount: string;
  page: number;
  pageSize: number;
  paymentStatus: OrderPaymentStatus | "all";
  q: string;
  slotName: string;
  source: OrderSource | "all";
  status: OrderStatus | "all";
};

export type OrderListRow = {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  source: OrderSource;
  fulfillmentMode: FulfillmentMode;
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  scheduledDate: string;
  requestedTime: string | null;
  slotName: string | null;
  totalAmount: string;
  createdAt: Date;
  notes: string | null;
  itemsSummary: string;
};

export type OrderListMetrics = {
  dueToday: number;
  unpaidValue: string;
};

export type OrderSlotOption = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
};

export type OrderAddressOption = {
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
  isDefault: boolean;
};

export type OrderCustomerOption = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  addresses: OrderAddressOption[];
};

export type OrderMenuCategoryOption = {
  id: string;
  name: string;
};

export type OrderMenuItemOption = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  prepTimeMinutes: number | null;
};

export type OrderMenuVariantOption = {
  id: string;
  menuItemId: string;
  name: string;
  price: string;
  pricingUnit: string;
  isDefault: boolean;
};

export type OrderCreationData =
  | {
      status: "authenticated";
      customers: OrderCustomerOption[];
      menuCategories: OrderMenuCategoryOption[];
      menuItems: OrderMenuItemOption[];
      menuVariants: OrderMenuVariantOption[];
      slots: OrderSlotOption[];
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      customers: [];
      menuCategories: [];
      menuItems: [];
      menuVariants: [];
      slots: [];
    };

export type OrderManagementData =
  | {
      status: "authenticated";
      filters: OrderListFilters;
      orders: OrderListRow[];
      metrics: OrderListMetrics;
      pageCount: number;
      slots: OrderSlotOption[];
      total: number;
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      filters: OrderListFilters;
      orders: [];
      metrics: OrderListMetrics;
      pageCount: 0;
      slots: [];
      total: 0;
    };

export type OrderDetail = {
  id: string;
  orderNumber: string;
  customerId: string;
  source: OrderSource;
  fulfillmentMode: FulfillmentMode;
  status: OrderStatus;
  scheduledDate: string;
  slotId: string | null;
  slotName: string | null;
  slotStartTime: string | null;
  slotEndTime: string | null;
  requestedTime: string | null;
  customerName: string;
  customerPhone: string;
  customerPhoneNormalized: string;
  customerSnapshot: {
    id: string;
    name: string;
    phone: string;
    phoneNormalized: string;
  };
  addressId: string | null;
  deliveryAddressSnapshot: {
    id?: string;
    label?: string;
    recipientName?: string | null;
    phone?: string | null;
    line1: string;
    line2?: string | null;
    landmark?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    deliveryInstructions?: string | null;
  } | null;
  dineInLabel: string | null;
  partySize: number | null;
  subtotalAmount: string;
  discountAmount: string;
  packagingAmount: string;
  deliveryAmount: string;
  taxAmount: string;
  roundingAmount: string;
  totalAmount: string;
  paymentStatus: OrderPaymentStatus;
  notes: string | null;
  internalNotes: string | null;
  placedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  customer: {
    id: string;
    name: string;
    phone: string;
    whatsappPhone: string | null;
  };
  items: {
    id: string;
    categoryId: string | null;
    categoryName: string | null;
    customerNote: string | null;
    discountAmount: string;
    itemName: string;
    kitchenNote: string | null;
    lineTotal: string;
    menuItemId: string | null;
    menuItemSnapshot: Record<string, unknown> | null;
    pricingUnit: string;
    quantity: string;
    selectedOptionsSnapshot: Record<string, unknown>[] | null;
    taxAmount: string;
    taxRateSnapshot: string | null;
    unitPrice: string;
    variantId: string | null;
    variantName: string | null;
  }[];
  allocations: {
    id: string;
    amount: string;
    paymentId: string;
    paymentAmount: string;
    paymentMethod: string;
    paymentStatus: string;
    paidAt: Date | null;
  }[];
  availablePayments: {
    id: string;
    amount: string;
    method: string;
    status: string;
    paidAt: Date | null;
    unallocatedAmount: string;
  }[];
  movableAllocations: {
    id: string;
    amount: string;
    paymentId: string;
    paymentAmount: string;
    paymentStatus: string;
    targetLabel: string;
    targetType: "order" | "subscriptionCharge";
  }[];
  menuCategories: OrderMenuCategoryOption[];
  menuItems: OrderMenuItemOption[];
  menuVariants: OrderMenuVariantOption[];
  customers: OrderCustomerOption[];
  slots: OrderSlotOption[];
} | null;

const defaultFilters: OrderListFilters = {
  createdFrom: "",
  createdTo: "",
  fulfillmentMode: "all",
  maxAmount: "",
  minAmount: "",
  page: 1,
  pageSize: 10,
  paymentStatus: "all",
  q: "",
  slotName: "all",
  source: "all",
  status: "all",
};

const emptyMetrics: OrderListMetrics = { dueToday: 0, unpaidValue: "0" };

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

export function parseOrderFilters(searchParams: Record<string, string | string[] | undefined>): OrderListFilters {
  return {
    createdFrom: firstParam(searchParams.createdFrom)?.trim() ?? "",
    createdTo: firstParam(searchParams.createdTo)?.trim() ?? "",
    fulfillmentMode: parseEnum(firstParam(searchParams.fulfillmentMode), fulfillmentModeOptions, "all"),
    maxAmount: firstParam(searchParams.maxAmount)?.trim() ?? "",
    minAmount: firstParam(searchParams.minAmount)?.trim() ?? "",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize), 50),
    paymentStatus: parseEnum(firstParam(searchParams.paymentStatus), orderPaymentStatusOptions, "all"),
    q: firstParam(searchParams.q)?.trim() ?? "",
    slotName: firstParam(searchParams.slotName)?.trim() || "all",
    source: parseEnum(firstParam(searchParams.source), orderSourceOptions, "all"),
    status: parseEnum(firstParam(searchParams.status), orderStatusOptions, "all"),
  };
}

async function getAuthenticatedTenant() {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated" as const, tenantId: null };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant" as const, tenantId: null };
  }

  if (!isTenantFeaturePolicyEnabled(tenant.settings, featurePolicies.orders)) {
    return { status: "feature_disabled" as const, tenantId: null };
  }

  return { status: "authenticated" as const, tenantId: getCurrentTenantId(user) };
}

async function getActiveSlots(tenantId: string): Promise<OrderSlotOption[]> {
  const rows = await db
    .select({
      id: fulfillmentSlots.id,
      name: fulfillmentSlots.name,
      startTime: fulfillmentSlots.startTime,
      endTime: fulfillmentSlots.endTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.isActive, true)))
    .orderBy(asc(fulfillmentSlots.sortOrder), asc(fulfillmentSlots.startTime), asc(fulfillmentSlots.name));

  return rows;
}

async function getTenantCustomerOptions(tenantId: string): Promise<OrderCustomerOption[]> {
  const [customerRows, addressRows] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        phoneNormalized: customers.phoneNormalized,
      })
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .orderBy(asc(customers.name)),
    db
      .select({
        id: customerAddresses.id,
        customerId: customerAddresses.customerId,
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
        isDefault: customerAddresses.isDefault,
      })
      .from(customerAddresses)
      .where(eq(customerAddresses.tenantId, tenantId))
      .orderBy(desc(customerAddresses.isDefault), asc(customerAddresses.label)),
  ]);

  const addressesByCustomer = new Map<string, OrderAddressOption[]>();

  for (const address of addressRows) {
    const addresses = addressesByCustomer.get(address.customerId) ?? [];
    addresses.push({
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
      isDefault: address.isDefault,
    });
    addressesByCustomer.set(address.customerId, addresses);
  }

  return customerRows.map((customer) => ({
    id: customer.id,
    name: customer.name,
    phone: customer.phone,
    phoneNormalized: customer.phoneNormalized,
    addresses: addressesByCustomer.get(customer.id) ?? [],
  }));
}

export async function getOrderManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<OrderManagementData> {
  const filters = parseOrderFilters(searchParams);
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return { status: auth.status, filters, metrics: emptyMetrics, orders: [], pageCount: 0, slots: [], total: 0 };
  }

  const tenantId = auth.tenantId;
  const minAmount = parseAmount(filters.minAmount);
  const maxAmount = parseAmount(filters.maxAmount);
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  const conditions = [eq(orders.tenantId, tenantId), eq(customers.tenantId, tenantId)];

  if (filters.source !== "all") {
    conditions.push(eq(orders.source, filters.source));
  }

  if (filters.fulfillmentMode !== "all") {
    conditions.push(eq(orders.fulfillmentMode, filters.fulfillmentMode));
  }

  if (filters.status !== "all") {
    conditions.push(eq(orders.status, filters.status));
  }

  if (filters.paymentStatus !== "all") {
    conditions.push(eq(orders.paymentStatus, filters.paymentStatus));
  }

  if (filters.slotName !== "all") {
    conditions.push(eq(orders.slotName, filters.slotName));
  }

  if (minAmount) {
    conditions.push(gte(orders.totalAmount, minAmount));
  }

  if (maxAmount) {
    conditions.push(lte(orders.totalAmount, maxAmount));
  }

  if (createdFrom) {
    conditions.push(gte(orders.createdAt, createdFrom));
  }

  if (createdTo) {
    conditions.push(lte(orders.createdAt, createdTo));
  }

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchCondition = or(
      ilike(orders.orderNumber, pattern),
      ilike(orders.customerName, pattern),
      ilike(orders.customerPhone, pattern),
      ilike(customers.name, pattern),
      ilike(customers.phone, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const whereClause = and(...conditions);
  const [countRows, slots, metricRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(whereClause),
    getActiveSlots(tenantId),
    db
      .select({
        paymentStatus: orders.paymentStatus,
        scheduledDate: orders.scheduledDate,
        status: orders.status,
        totalAmount: orders.totalAmount,
      })
      .from(orders)
      .where(eq(orders.tenantId, tenantId)),
  ]);
  const totalRows = Number(countRows[0]?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(totalRows / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const offset = (page - 1) * filters.pageSize;

  const orderRows = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerId: orders.customerId,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      source: orders.source,
      fulfillmentMode: orders.fulfillmentMode,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      scheduledDate: orders.scheduledDate,
      requestedTime: orders.requestedTime,
      slotName: orders.slotName,
      totalAmount: orders.totalAmount,
      createdAt: orders.createdAt,
      notes: orders.notes,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(whereClause)
    .orderBy(desc(orders.createdAt))
    .limit(filters.pageSize)
    .offset(offset);

  const itemRows =
    orderRows.length === 0
      ? []
      : await db
          .select({
            itemName: orderItems.itemName,
            orderId: orderItems.orderId,
            quantity: orderItems.quantity,
          })
          .from(orderItems)
          .where(and(eq(orderItems.tenantId, tenantId), inArray(orderItems.orderId, orderRows.map((order) => order.id))))
          .orderBy(asc(orderItems.itemName));
  const itemSummaryByOrder = new Map<string, string[]>();

  for (const item of itemRows) {
    const summary = itemSummaryByOrder.get(item.orderId) ?? [];
    summary.push(`${Number(item.quantity)}x ${item.itemName}`);
    itemSummaryByOrder.set(item.orderId, summary);
  }

  const today = new Date().toISOString().slice(0, 10);
  const dueStatuses: OrderStatus[] = ["confirmed", "in_prep", "ready", "out_for_delivery"];
  const metrics = metricRows.reduce<OrderListMetrics>(
    (summary, order) => ({
      dueToday:
        summary.dueToday + (order.scheduledDate === today && dueStatuses.includes(order.status) ? 1 : 0),
      unpaidValue:
        String(
          Number(summary.unpaidValue) +
            (order.paymentStatus === "unpaid" || order.paymentStatus === "partial" ? Number(order.totalAmount) : 0),
        ),
    }),
    emptyMetrics,
  );

  return {
    status: "authenticated",
    filters: { ...filters, page },
    metrics,
    orders: orderRows.map((order) => ({ ...order, itemsSummary: itemSummaryByOrder.get(order.id)?.join(", ") ?? "No items" })),
    pageCount,
    slots,
    total: totalRows,
  };
}

export type OrderExportRow = {
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  fulfillmentMode: FulfillmentMode;
  itemsSummary: string;
  notes: string | null;
  orderNumber: string;
  paymentStatus: OrderPaymentStatus;
  requestedTime: string | null;
  scheduledDate: string;
  slotName: string | null;
  source: OrderSource;
  status: OrderStatus;
  totalAmount: string;
};

/**
 * Returns the complete filtered data set for a dated export. The date guard is
 * intentionally here, rather than only in the UI, so exports cannot be used to
 * unintentionally download a workspace's entire order history.
 */
export async function getOrderExportData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<OrderExportRow[]> {
  const filters = parseOrderFilters(searchParams);

  if (!filters.createdFrom || !filters.createdTo) {
    throw new Error("Choose both a start and end date before exporting orders.");
  }

  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    throw new Error("You do not have access to export orders.");
  }

  const minAmount = parseAmount(filters.minAmount);
  const maxAmount = parseAmount(filters.maxAmount);
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);

  if (!createdFrom || !createdTo || createdFrom > createdTo) {
    throw new Error("Choose a valid date range before exporting orders.");
  }

  const conditions = [eq(orders.tenantId, auth.tenantId), eq(customers.tenantId, auth.tenantId)];

  if (filters.source !== "all") conditions.push(eq(orders.source, filters.source));
  if (filters.fulfillmentMode !== "all") conditions.push(eq(orders.fulfillmentMode, filters.fulfillmentMode));
  if (filters.status !== "all") conditions.push(eq(orders.status, filters.status));
  if (filters.paymentStatus !== "all") conditions.push(eq(orders.paymentStatus, filters.paymentStatus));
  if (filters.slotName !== "all") conditions.push(eq(orders.slotName, filters.slotName));
  if (minAmount) conditions.push(gte(orders.totalAmount, minAmount));
  if (maxAmount) conditions.push(lte(orders.totalAmount, maxAmount));
  conditions.push(gte(orders.createdAt, createdFrom), lte(orders.createdAt, createdTo));

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchCondition = or(
      ilike(orders.orderNumber, pattern),
      ilike(orders.customerName, pattern),
      ilike(orders.customerPhone, pattern),
      ilike(customers.name, pattern),
      ilike(customers.phone, pattern),
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await db
    .select({
      createdAt: orders.createdAt,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      fulfillmentMode: orders.fulfillmentMode,
      id: orders.id,
      notes: orders.notes,
      orderNumber: orders.orderNumber,
      paymentStatus: orders.paymentStatus,
      requestedTime: orders.requestedTime,
      scheduledDate: orders.scheduledDate,
      slotName: orders.slotName,
      source: orders.source,
      status: orders.status,
      totalAmount: orders.totalAmount,
    })
    .from(orders)
    .innerJoin(customers, eq(orders.customerId, customers.id))
    .where(and(...conditions))
    .orderBy(desc(orders.createdAt));

  const itemRows =
    rows.length === 0
      ? []
      : await db
          .select({ itemName: orderItems.itemName, orderId: orderItems.orderId, quantity: orderItems.quantity })
          .from(orderItems)
          .where(and(eq(orderItems.tenantId, auth.tenantId), inArray(orderItems.orderId, rows.map((row) => row.id))))
          .orderBy(asc(orderItems.itemName));
  const itemsByOrder = new Map<string, string[]>();

  for (const item of itemRows) {
    const items = itemsByOrder.get(item.orderId) ?? [];
    items.push(`${Number(item.quantity)}x ${item.itemName}`);
    itemsByOrder.set(item.orderId, items);
  }

  return rows.map(({ id, ...order }) => ({ ...order, itemsSummary: itemsByOrder.get(id)?.join(", ") ?? "" }));
}

export async function getOrderCreationData(): Promise<OrderCreationData> {
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return {
      status: auth.status,
      customers: [],
      menuCategories: [],
      menuItems: [],
      menuVariants: [],
      slots: [],
    };
  }

  const tenantId = auth.tenantId;
  const [customerRows, addressRows, categoryRows, itemRows, variantRows, slots] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        phoneNormalized: customers.phoneNormalized,
      })
      .from(customers)
      .where(eq(customers.tenantId, tenantId))
      .orderBy(asc(customers.name)),
    db
      .select({
        id: customerAddresses.id,
        customerId: customerAddresses.customerId,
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
        isDefault: customerAddresses.isDefault,
      })
      .from(customerAddresses)
      .where(eq(customerAddresses.tenantId, tenantId))
      .orderBy(desc(customerAddresses.isDefault), asc(customerAddresses.label)),
    db
      .select({ id: menuCategories.id, name: menuCategories.name })
      .from(menuCategories)
      .where(and(eq(menuCategories.tenantId, tenantId), eq(menuCategories.isActive, true)))
      .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name)),
    db
      .select({
        id: menuItems.id,
        categoryId: menuItems.categoryId,
        categoryName: menuCategories.name,
        name: menuItems.name,
        description: menuItems.description,
        prepTimeMinutes: menuItems.prepTimeMinutes,
      })
      .from(menuItems)
      .innerJoin(
        menuCategories,
        and(
          eq(menuCategories.tenantId, tenantId),
          eq(menuCategories.id, menuItems.categoryId),
          eq(menuCategories.isActive, true),
        ),
      )
      .where(and(eq(menuItems.tenantId, tenantId), eq(menuItems.isActive, true)))
      .orderBy(asc(menuCategories.sortOrder), asc(menuItems.sortOrder), asc(menuItems.name)),
    db
      .select({
        id: menuItemVariants.id,
        menuItemId: menuItemVariants.menuItemId,
        name: menuItemVariants.name,
        price: menuItemVariants.price,
        pricingUnit: menuItemVariants.pricingUnit,
        isDefault: menuItemVariants.isDefault,
      })
      .from(menuItemVariants)
      .innerJoin(
        menuItems,
        and(
          eq(menuItems.tenantId, tenantId),
          eq(menuItems.id, menuItemVariants.menuItemId),
          eq(menuItems.isActive, true),
        ),
      )
      .where(and(eq(menuItemVariants.tenantId, tenantId), eq(menuItemVariants.isActive, true)))
      .orderBy(desc(menuItemVariants.isDefault), asc(menuItemVariants.sortOrder), asc(menuItemVariants.name)),
    getActiveSlots(tenantId),
  ]);

  const addressesByCustomer = new Map<string, OrderAddressOption[]>();

  for (const address of addressRows) {
    const addresses = addressesByCustomer.get(address.customerId) ?? [];
    addresses.push({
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
      isDefault: address.isDefault,
    });
    addressesByCustomer.set(address.customerId, addresses);
  }

  return {
    status: "authenticated",
    customers: customerRows.map((customer) => ({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      phoneNormalized: customer.phoneNormalized,
      addresses: addressesByCustomer.get(customer.id) ?? [],
    })),
    menuCategories: categoryRows,
    menuItems: itemRows,
    menuVariants: variantRows,
    slots,
  };
}

export async function getTenantOrder(orderId: string): Promise<OrderDetail> {
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return null;
  }

  const [order] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerId: orders.customerId,
      source: orders.source,
      fulfillmentMode: orders.fulfillmentMode,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      customerPhoneNormalized: orders.customerPhoneNormalized,
      customerSnapshot: orders.customerSnapshot,
      addressId: orders.addressId,
      deliveryAddressSnapshot: orders.deliveryAddressSnapshot,
      dineInLabel: orders.dineInLabel,
      partySize: orders.partySize,
      status: orders.status,
      scheduledDate: orders.scheduledDate,
      slotId: orders.slotId,
      slotName: orders.slotName,
      slotStartTime: orders.slotStartTime,
      slotEndTime: orders.slotEndTime,
      requestedTime: orders.requestedTime,
      subtotalAmount: orders.subtotalAmount,
      discountAmount: orders.discountAmount,
      packagingAmount: orders.packagingAmount,
      deliveryAmount: orders.deliveryAmount,
      taxAmount: orders.taxAmount,
      roundingAmount: orders.roundingAmount,
      totalAmount: orders.totalAmount,
      paymentStatus: orders.paymentStatus,
      notes: orders.notes,
      internalNotes: orders.internalNotes,
      placedAt: orders.placedAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
      currentCustomerName: customers.name,
      currentCustomerPhone: customers.phone,
      currentCustomerWhatsappPhone: customers.whatsappPhone,
    })
    .from(orders)
    .innerJoin(customers, and(eq(customers.tenantId, auth.tenantId), eq(customers.id, orders.customerId)))
    .where(and(eq(orders.tenantId, auth.tenantId), eq(orders.id, orderId)))
    .limit(1);

  if (!order) {
    return null;
  }

  const [itemRows, allocationRows, customerPaymentRows, slots, categoryRows, itemOptionRows, variantRows, customerOptions] = await Promise.all([
    db
      .select({
        id: orderItems.id,
        categoryId: orderItems.categoryId,
        categoryName: orderItems.categoryName,
        customerNote: orderItems.customerNote,
        discountAmount: orderItems.discountAmount,
        itemName: orderItems.itemName,
        kitchenNote: orderItems.kitchenNote,
        lineTotal: orderItems.lineTotal,
        menuItemId: orderItems.menuItemId,
        menuItemSnapshot: orderItems.menuItemSnapshot,
        pricingUnit: orderItems.pricingUnit,
        quantity: orderItems.quantity,
        selectedOptionsSnapshot: orderItems.selectedOptionsSnapshot,
        taxAmount: orderItems.taxAmount,
        taxRateSnapshot: orderItems.taxRateSnapshot,
        unitPrice: orderItems.unitPrice,
        variantId: orderItems.variantId,
        variantName: orderItems.variantName,
      })
      .from(orderItems)
      .where(and(eq(orderItems.tenantId, auth.tenantId), eq(orderItems.orderId, order.id)))
      .orderBy(asc(orderItems.itemName)),
    db
      .select({
        id: paymentAllocations.id,
        amount: paymentAllocations.amount,
        paymentId: payments.id,
        paymentAmount: payments.amount,
        paymentMethod: payments.method,
        paymentStatus: payments.status,
        paidAt: payments.paidAt,
      })
      .from(paymentAllocations)
      .innerJoin(payments, and(eq(payments.tenantId, auth.tenantId), eq(payments.id, paymentAllocations.paymentId)))
      .where(and(eq(paymentAllocations.tenantId, auth.tenantId), eq(paymentAllocations.orderId, order.id)))
      .orderBy(desc(paymentAllocations.createdAt)),
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        method: payments.method,
        status: payments.status,
        paidAt: payments.paidAt,
      })
      .from(payments)
      .where(and(eq(payments.tenantId, auth.tenantId), eq(payments.customerId, order.customerId)))
      .orderBy(desc(payments.createdAt)),
    getActiveSlots(auth.tenantId),
    db
      .select({ id: menuCategories.id, name: menuCategories.name })
      .from(menuCategories)
      .where(and(eq(menuCategories.tenantId, auth.tenantId), eq(menuCategories.isActive, true)))
      .orderBy(asc(menuCategories.sortOrder), asc(menuCategories.name)),
    db
      .select({
        id: menuItems.id,
        categoryId: menuItems.categoryId,
        categoryName: menuCategories.name,
        name: menuItems.name,
        description: menuItems.description,
        prepTimeMinutes: menuItems.prepTimeMinutes,
      })
      .from(menuItems)
      .innerJoin(
        menuCategories,
        and(
          eq(menuCategories.tenantId, auth.tenantId),
          eq(menuCategories.id, menuItems.categoryId),
          eq(menuCategories.isActive, true),
        ),
      )
      .where(and(eq(menuItems.tenantId, auth.tenantId), eq(menuItems.isActive, true)))
      .orderBy(asc(menuCategories.sortOrder), asc(menuItems.sortOrder), asc(menuItems.name)),
    db
      .select({
        id: menuItemVariants.id,
        menuItemId: menuItemVariants.menuItemId,
        name: menuItemVariants.name,
        price: menuItemVariants.price,
        pricingUnit: menuItemVariants.pricingUnit,
        isDefault: menuItemVariants.isDefault,
      })
      .from(menuItemVariants)
      .innerJoin(
        menuItems,
        and(
          eq(menuItems.tenantId, auth.tenantId),
          eq(menuItems.id, menuItemVariants.menuItemId),
          eq(menuItems.isActive, true),
        ),
      )
      .where(and(eq(menuItemVariants.tenantId, auth.tenantId), eq(menuItemVariants.isActive, true)))
      .orderBy(desc(menuItemVariants.isDefault), asc(menuItemVariants.sortOrder), asc(menuItemVariants.name)),
    getTenantCustomerOptions(auth.tenantId),
  ]);

  const customerPaymentIds = customerPaymentRows.map((payment) => payment.id);
  const customerAllocationRows =
    customerPaymentIds.length === 0
      ? []
      : await db
          .select({
            id: paymentAllocations.id,
            amount: paymentAllocations.amount,
            orderId: paymentAllocations.orderId,
            paymentId: paymentAllocations.paymentId,
            subscriptionChargeId: paymentAllocations.subscriptionChargeId,
          })
          .from(paymentAllocations)
          .where(and(eq(paymentAllocations.tenantId, auth.tenantId), inArray(paymentAllocations.paymentId, customerPaymentIds)));
  const allocatedByPayment = new Map<string, number>();

  for (const allocation of customerAllocationRows) {
    allocatedByPayment.set(allocation.paymentId, (allocatedByPayment.get(allocation.paymentId) ?? 0) + Number(allocation.amount));
  }

  const movableRows = customerAllocationRows.filter((allocation) => allocation.orderId !== order.id);
  const movableOrderIds = Array.from(new Set(movableRows.map((allocation) => allocation.orderId).filter((id): id is string => Boolean(id))));
  const movableChargeIds = Array.from(
    new Set(movableRows.map((allocation) => allocation.subscriptionChargeId).filter((id): id is string => Boolean(id))),
  );
  const [movableOrders, movableCharges] = await Promise.all([
    movableOrderIds.length === 0
      ? []
      : db
          .select({ id: orders.id, orderNumber: orders.orderNumber })
          .from(orders)
          .where(and(eq(orders.tenantId, auth.tenantId), inArray(orders.id, movableOrderIds))),
    movableChargeIds.length === 0
      ? []
      : db
          .select({
            id: subscriptionCharges.id,
            periodStartDate: subscriptionCharges.periodStartDate,
            periodEndDate: subscriptionCharges.periodEndDate,
            subscriptionNumber: subscriptions.subscriptionNumber,
          })
          .from(subscriptionCharges)
          .innerJoin(
            subscriptions,
            and(eq(subscriptions.tenantId, auth.tenantId), eq(subscriptions.id, subscriptionCharges.subscriptionId)),
          )
          .where(and(eq(subscriptionCharges.tenantId, auth.tenantId), inArray(subscriptionCharges.id, movableChargeIds))),
  ]);
  const orderLabelById = new Map(movableOrders.map((row) => [row.id, row.orderNumber]));
  const chargeLabelById = new Map(
    movableCharges.map((row) => [
      row.id,
      `${row.subscriptionNumber} ${row.periodStartDate} to ${row.periodEndDate}`,
    ]),
  );
  const paymentById = new Map(customerPaymentRows.map((payment) => [payment.id, payment]));

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    customerId: order.customerId,
    source: order.source,
    fulfillmentMode: order.fulfillmentMode,
    status: order.status,
    scheduledDate: order.scheduledDate,
    slotId: order.slotId,
    slotName: order.slotName,
    slotStartTime: order.slotStartTime,
    slotEndTime: order.slotEndTime,
    requestedTime: order.requestedTime,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerPhoneNormalized: order.customerPhoneNormalized,
    customerSnapshot: order.customerSnapshot,
    addressId: order.addressId,
    deliveryAddressSnapshot: order.deliveryAddressSnapshot,
    dineInLabel: order.dineInLabel,
    partySize: order.partySize,
    subtotalAmount: order.subtotalAmount,
    discountAmount: order.discountAmount,
    packagingAmount: order.packagingAmount,
    deliveryAmount: order.deliveryAmount,
    taxAmount: order.taxAmount,
    roundingAmount: order.roundingAmount,
    totalAmount: order.totalAmount,
    paymentStatus: order.paymentStatus,
    notes: order.notes,
    internalNotes: order.internalNotes,
    placedAt: order.placedAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    customer: {
      id: order.customerId,
      name: order.currentCustomerName,
      phone: order.currentCustomerPhone,
      whatsappPhone: order.currentCustomerWhatsappPhone,
    },
    items: itemRows.map((item) => ({
      ...item,
      menuItemSnapshot: item.menuItemSnapshot as Record<string, unknown> | null,
      selectedOptionsSnapshot: item.selectedOptionsSnapshot as Record<string, unknown>[] | null,
    })),
    allocations: allocationRows,
    availablePayments: customerPaymentRows
      .map((payment) => ({
        ...payment,
        unallocatedAmount: (Number(payment.amount) - (allocatedByPayment.get(payment.id) ?? 0)).toFixed(2),
      }))
      .filter((payment) => Number(payment.unallocatedAmount) > 0),
    movableAllocations: movableRows.map((allocation) => {
      const payment = paymentById.get(allocation.paymentId);

      return {
        id: allocation.id,
        amount: allocation.amount,
        paymentId: allocation.paymentId,
        paymentAmount: payment?.amount ?? "0.00",
        paymentStatus: payment?.status ?? "pending",
        targetLabel: allocation.orderId
          ? orderLabelById.get(allocation.orderId) ?? "Order"
          : chargeLabelById.get(allocation.subscriptionChargeId ?? "") ?? "Subscription charge",
        targetType: allocation.orderId ? "order" : "subscriptionCharge",
      };
    }),
    menuCategories: categoryRows,
    menuItems: itemOptionRows,
    menuVariants: variantRows,
    customers: customerOptions,
    slots,
  };
}
