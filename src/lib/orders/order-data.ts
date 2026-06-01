import "server-only";

import { and, asc, count, desc, eq, gte, ilike, lte, or } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  customerAddresses,
  customers,
  db,
  fulfillmentSlots,
  menuCategories,
  menuItems,
  menuItemVariants,
  orders,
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
      pageCount: number;
      slots: OrderSlotOption[];
      total: number;
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      filters: OrderListFilters;
      orders: [];
      pageCount: 0;
      slots: [];
      total: 0;
    };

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

export async function getOrderManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<OrderManagementData> {
  const filters = parseOrderFilters(searchParams);
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return { status: auth.status, filters, orders: [], pageCount: 0, slots: [], total: 0 };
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
  const [countRows, slots] = await Promise.all([
    db
      .select({ total: count() })
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(whereClause),
    getActiveSlots(tenantId),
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

  return {
    status: "authenticated",
    filters: { ...filters, page },
    orders: orderRows,
    pageCount,
    slots,
    total: totalRows,
  };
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

export async function getTenantOrder(orderId: string) {
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return null;
  }

  const [order] = await db
    .select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      customerName: orders.customerName,
      status: orders.status,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, auth.tenantId), eq(orders.id, orderId)))
    .limit(1);

  return order ?? null;
}
