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
  subscriptionPlans,
  subscriptions,
  subscriptionServices,
} from "@/lib/db";
import { featurePolicies, isTenantFeaturePolicyEnabled } from "@/lib/features/tenant-features";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";
import type {
  SubscriptionBillingCycle,
  SubscriptionFrequency,
  SubscriptionPriceMode,
  SubscriptionServiceSource,
  SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { subscriptionStatusOptions } from "@/lib/subscriptions/subscription-options";

export type SubscriptionListFilters = {
  createdFrom: string;
  createdTo: string;
  page: number;
  pageSize: number;
  q: string;
  startFrom: string;
  startTo: string;
  status: SubscriptionStatus | "all";
};

export type SubscriptionListRow = {
  id: string;
  subscriptionNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string | null;
  billingCycle: SubscriptionBillingCycle;
  priceMode: SubscriptionPriceMode;
  cycleAmount: string;
  sourceType: SubscriptionServiceSource | null;
  serviceName: string | null;
  frequency: SubscriptionFrequency | null;
  slotName: string | null;
  createdAt: Date;
  notes: string | null;
};

export type SubscriptionCustomerOption = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
  addresses: SubscriptionAddressOption[];
};

export type SubscriptionAddressOption = {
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

export type SubscriptionSlotOption = {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
};

export type SubscriptionPlanOption = {
  id: string;
  name: string;
  description: string | null;
  baseCycleAmount: string | null;
};

export type SubscriptionMenuCategoryOption = {
  id: string;
  name: string;
};

export type SubscriptionMenuItemOption = {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
};

export type SubscriptionMenuVariantOption = {
  id: string;
  menuItemId: string;
  name: string;
  price: string;
  pricingUnit: string;
  isDefault: boolean;
};

export type SubscriptionCreationData =
  | {
      status: "authenticated";
      allowPlanSubscriptions: boolean;
      allowProductSubscriptions: boolean;
      customers: SubscriptionCustomerOption[];
      menuCategories: SubscriptionMenuCategoryOption[];
      menuItems: SubscriptionMenuItemOption[];
      menuVariants: SubscriptionMenuVariantOption[];
      plans: SubscriptionPlanOption[];
      slots: SubscriptionSlotOption[];
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      allowPlanSubscriptions: false;
      allowProductSubscriptions: false;
      customers: [];
      menuCategories: [];
      menuItems: [];
      menuVariants: [];
      plans: [];
      slots: [];
    };

export type SubscriptionManagementData =
  | {
      status: "authenticated";
      filters: SubscriptionListFilters;
      pageCount: number;
      subscriptions: SubscriptionListRow[];
      total: number;
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      filters: SubscriptionListFilters;
      pageCount: 0;
      subscriptions: [];
      total: 0;
    };

export type SubscriptionDetail =
  | {
      id: string;
      subscriptionNumber: string;
      customerName: string;
      customerPhone: string;
      status: SubscriptionStatus;
      startDate: string;
      endDate: string | null;
      billingCycle: SubscriptionBillingCycle;
      priceMode: SubscriptionPriceMode;
      cycleAmount: string;
      notes: string | null;
      createdAt: Date;
      service: {
        sourceType: SubscriptionServiceSource;
        serviceName: string;
        serviceDescription: string | null;
        quantity: string;
        pricingUnit: string;
        unitPrice: string;
        frequency: SubscriptionFrequency;
        daysOfWeek: number[] | null;
        fulfillmentMode: "delivery" | "pickup" | "dine_in";
        slotName: string | null;
        requestedTime: string | null;
      } | null;
    }
  | null;

const defaultFilters: SubscriptionListFilters = {
  createdFrom: "",
  createdTo: "",
  page: 1,
  pageSize: 10,
  q: "",
  startFrom: "",
  startTo: "",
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

export function parseSubscriptionFilters(
  searchParams: Record<string, string | string[] | undefined>,
): SubscriptionListFilters {
  return {
    createdFrom: firstParam(searchParams.createdFrom)?.trim() ?? "",
    createdTo: firstParam(searchParams.createdTo)?.trim() ?? "",
    page: parsePositiveInt(searchParams.page, defaultFilters.page),
    pageSize: Math.min(parsePositiveInt(searchParams.pageSize, defaultFilters.pageSize), 50),
    q: firstParam(searchParams.q)?.trim() ?? "",
    startFrom: firstParam(searchParams.startFrom)?.trim() ?? "",
    startTo: firstParam(searchParams.startTo)?.trim() ?? "",
    status: parseEnum(firstParam(searchParams.status), subscriptionStatusOptions, "all"),
  };
}

async function getAuthenticatedTenant() {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated" as const, tenant: null, tenantId: null };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant" as const, tenant: null, tenantId: null };
  }

  if (!isTenantFeaturePolicyEnabled(tenant.settings, featurePolicies.subscriptions)) {
    return { status: "feature_disabled" as const, tenant: null, tenantId: null };
  }

  return { status: "authenticated" as const, tenant, tenantId: getCurrentTenantId(user) };
}

async function getActiveSlots(tenantId: string): Promise<SubscriptionSlotOption[]> {
  return db
    .select({
      id: fulfillmentSlots.id,
      name: fulfillmentSlots.name,
      startTime: fulfillmentSlots.startTime,
      endTime: fulfillmentSlots.endTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.isActive, true)))
    .orderBy(asc(fulfillmentSlots.sortOrder), asc(fulfillmentSlots.startTime), asc(fulfillmentSlots.name));
}

export async function getSubscriptionManagementData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<SubscriptionManagementData> {
  const filters = parseSubscriptionFilters(searchParams);
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return { status: auth.status, filters, pageCount: 0, subscriptions: [], total: 0 };
  }

  const tenantId = auth.tenantId;
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  const conditions = [eq(subscriptions.tenantId, tenantId), eq(customers.tenantId, tenantId)];

  if (filters.status !== "all") {
    conditions.push(eq(subscriptions.status, filters.status));
  }

  if (filters.startFrom) {
    conditions.push(gte(subscriptions.startDate, filters.startFrom));
  }

  if (filters.startTo) {
    conditions.push(lte(subscriptions.startDate, filters.startTo));
  }

  if (createdFrom) {
    conditions.push(gte(subscriptions.createdAt, createdFrom));
  }

  if (createdTo) {
    conditions.push(lte(subscriptions.createdAt, createdTo));
  }

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchCondition = or(
      ilike(subscriptions.subscriptionNumber, pattern),
      ilike(customers.name, pattern),
      ilike(customers.phone, pattern),
      ilike(customers.phoneNormalized, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const whereClause = and(...conditions);
  const countRows = await db
    .select({ total: count() })
    .from(subscriptions)
    .innerJoin(customers, eq(subscriptions.customerId, customers.id))
    .where(whereClause);
  const totalRows = Number(countRows[0]?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(totalRows / filters.pageSize));
  const page = Math.min(filters.page, pageCount);
  const offset = (page - 1) * filters.pageSize;

  const rows = await db
    .select({
      id: subscriptions.id,
      subscriptionNumber: subscriptions.subscriptionNumber,
      customerId: subscriptions.customerId,
      customerName: customers.name,
      customerPhone: customers.phone,
      status: subscriptions.status,
      startDate: subscriptions.startDate,
      endDate: subscriptions.endDate,
      billingCycle: subscriptions.billingCycle,
      priceMode: subscriptions.priceMode,
      cycleAmount: subscriptions.cycleAmount,
      sourceType: subscriptionServices.sourceType,
      serviceName: subscriptionServices.serviceName,
      frequency: subscriptionServices.frequency,
      slotName: subscriptionServices.slotName,
      createdAt: subscriptions.createdAt,
      notes: subscriptions.notes,
    })
    .from(subscriptions)
    .innerJoin(customers, eq(subscriptions.customerId, customers.id))
    .leftJoin(subscriptionServices, eq(subscriptionServices.subscriptionId, subscriptions.id))
    .where(whereClause)
    .orderBy(desc(subscriptions.createdAt))
    .limit(filters.pageSize)
    .offset(offset);

  return {
    status: "authenticated",
    filters: { ...filters, page },
    pageCount,
    subscriptions: rows,
    total: totalRows,
  };
}

export async function getSubscriptionCreationData(): Promise<SubscriptionCreationData> {
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return {
      status: auth.status,
      allowPlanSubscriptions: false,
      allowProductSubscriptions: false,
      customers: [],
      menuCategories: [],
      menuItems: [],
      menuVariants: [],
      plans: [],
      slots: [],
    };
  }

  const tenantId = auth.tenantId;
  const allowPlanSubscriptions = auth.tenant.settings.enableSubscriptionPlans;
  const allowProductSubscriptions = auth.tenant.settings.enableRecurringProducts;
  const [customerRows, addressRows, planRows, categoryRows, itemRows, variantRows, slots] = await Promise.all([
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
      .select({
        id: subscriptionPlans.id,
        name: subscriptionPlans.name,
        description: subscriptionPlans.description,
        baseCycleAmount: subscriptionPlans.baseCycleAmount,
      })
      .from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.isActive, true)))
      .orderBy(asc(subscriptionPlans.sortOrder), asc(subscriptionPlans.name)),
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
      .innerJoin(menuCategories, eq(menuCategories.id, menuItems.categoryId))
      .where(
        and(
          eq(menuItems.tenantId, tenantId),
          eq(menuItems.isActive, true),
          eq(menuCategories.tenantId, tenantId),
          eq(menuCategories.isActive, true),
        ),
      )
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
      .innerJoin(menuItems, eq(menuItems.id, menuItemVariants.menuItemId))
      .where(
        and(
          eq(menuItemVariants.tenantId, tenantId),
          eq(menuItemVariants.isActive, true),
          eq(menuItems.tenantId, tenantId),
          eq(menuItems.isActive, true),
        ),
      )
      .orderBy(desc(menuItemVariants.isDefault), asc(menuItemVariants.sortOrder), asc(menuItemVariants.name)),
    getActiveSlots(tenantId),
  ]);

  const addressesByCustomer = new Map<string, SubscriptionAddressOption[]>();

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
    allowPlanSubscriptions,
    allowProductSubscriptions,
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
    plans: planRows,
    slots,
  };
}

export async function getTenantSubscription(subscriptionId: string): Promise<SubscriptionDetail> {
  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    return null;
  }

  const [row] = await db
    .select({
      id: subscriptions.id,
      subscriptionNumber: subscriptions.subscriptionNumber,
      customerName: customers.name,
      customerPhone: customers.phone,
      status: subscriptions.status,
      startDate: subscriptions.startDate,
      endDate: subscriptions.endDate,
      billingCycle: subscriptions.billingCycle,
      priceMode: subscriptions.priceMode,
      cycleAmount: subscriptions.cycleAmount,
      notes: subscriptions.notes,
      createdAt: subscriptions.createdAt,
      sourceType: subscriptionServices.sourceType,
      serviceName: subscriptionServices.serviceName,
      serviceDescription: subscriptionServices.serviceDescription,
      quantity: subscriptionServices.quantity,
      pricingUnit: subscriptionServices.pricingUnit,
      unitPrice: subscriptionServices.unitPrice,
      frequency: subscriptionServices.frequency,
      daysOfWeek: subscriptionServices.daysOfWeek,
      fulfillmentMode: subscriptionServices.fulfillmentMode,
      slotName: subscriptionServices.slotName,
      requestedTime: subscriptionServices.requestedTime,
    })
    .from(subscriptions)
    .innerJoin(customers, eq(customers.id, subscriptions.customerId))
    .leftJoin(subscriptionServices, eq(subscriptionServices.subscriptionId, subscriptions.id))
    .where(and(eq(subscriptions.tenantId, auth.tenantId), eq(subscriptions.id, subscriptionId)))
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    subscriptionNumber: row.subscriptionNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    status: row.status,
    startDate: row.startDate,
    endDate: row.endDate,
    billingCycle: row.billingCycle,
    priceMode: row.priceMode,
    cycleAmount: row.cycleAmount,
    notes: row.notes,
    createdAt: row.createdAt,
    service: row.sourceType
      ? {
          sourceType: row.sourceType,
          serviceName: row.serviceName ?? "Subscription service",
          serviceDescription: row.serviceDescription,
          quantity: row.quantity ?? "0",
          pricingUnit: row.pricingUnit ?? "cycle",
          unitPrice: row.unitPrice ?? "0",
          frequency: row.frequency ?? "daily",
          daysOfWeek: row.daysOfWeek,
          fulfillmentMode: row.fulfillmentMode ?? "delivery",
          slotName: row.slotName,
          requestedTime: row.requestedTime,
        }
      : null,
  };
}
