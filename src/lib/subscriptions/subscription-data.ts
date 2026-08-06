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
  paymentAllocations,
  payments,
  subscriptionPlanVariants,
  subscriptionPlans,
  subscriptionCharges,
  subscriptionServiceLogs,
  subscriptionServiceItems,
  subscriptions,
  subscriptionServices,
  type SubscriptionBillingBreakdownSnapshot,
  type SubscriptionPlanOptionGroup,
  type SubscriptionSelectedOptionSnapshot,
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
  billingDue: boolean;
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
  endDate: string;
  billingCycle: SubscriptionBillingCycle;
  priceMode: SubscriptionPriceMode;
  totalAmount: string;
  effectivePerServiceAmount: string;
  scheduledServiceCount: number;
  serviceCount: number;
  serviceSummary: string | null;
  sourceSummary: string | null;
  billingStatus: "unpaid" | "partial" | "paid" | "cancelled" | null;
  nextServiceDate: string | null;
  nextServiceSlot: string | null;
  createdAt: Date;
  notes: string | null;
};

export type SubscriptionListMetrics = {
  activeSubscriptions: number;
  billingDue: string;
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
  optionGroups: SubscriptionPlanOptionGroup[];
  variants: SubscriptionPlanVariantOption[];
};

export type SubscriptionPlanVariantOption = {
  id: string;
  planId: string;
  name: string;
  amount: string;
  isDefault: boolean;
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
  prepTimeMinutes: number | null;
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
      metrics: SubscriptionListMetrics;
      pageCount: number;
      subscriptions: SubscriptionListRow[];
      total: number;
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      filters: SubscriptionListFilters;
      metrics: SubscriptionListMetrics;
      pageCount: 0;
      subscriptions: [];
      total: 0;
    };

export type SubscriptionDetail =
  | {
      id: string;
      subscriptionNumber: string;
      customerId: string;
      customerName: string;
      customerPhone: string;
      customerWhatsappPhone: string | null;
      status: SubscriptionStatus;
      startDate: string;
      endDate: string;
      billingCycle: SubscriptionBillingCycle;
      priceMode: SubscriptionPriceMode;
      perServiceAmount: string;
      scheduledServiceCount: number;
      calculatedBaseAmount: string;
      overriddenBaseAmount: string | null;
      finalBaseAmount: string;
      discountAmount: string;
      discountedBaseAmount: string;
      taxRateSnapshot: string | null;
      taxAmount: string;
      totalAmount: string;
      effectivePerServiceAmount: string;
      billingBreakdown: SubscriptionBillingBreakdownSnapshot;
      notes: string | null;
      createdAt: Date;
      updatedAt: Date;
      customer: {
        id: string;
        name: string;
        phone: string;
        whatsappPhone: string | null;
      };
      services: {
        id: string;
        sourceType: SubscriptionServiceSource;
        planId: string | null;
        planVariantId: string | null;
        serviceName: string;
        serviceDescription: string | null;
        planSnapshot: {
          id: string;
          name: string;
          description?: string | null;
          variantId?: string | null;
          variantName?: string | null;
          variantAmount?: string | null;
        } | null;
        frequency: SubscriptionFrequency;
        daysOfWeek: number[] | null;
        fulfillmentMode: "delivery" | "pickup" | "dine_in";
        slotId: string | null;
        slotName: string | null;
        requestedTime: string | null;
        addressId: string | null;
        deliveryAddressSnapshot: Record<string, unknown> | null;
        selectedOptionsSnapshot: SubscriptionSelectedOptionSnapshot[];
        items: {
          id: string;
          menuItemId: string | null;
          variantId: string | null;
          itemName: string;
          variantName: string | null;
          categoryName: string | null;
          quantity: string;
          pricingUnit: string;
          unitPrice: string;
          lineTotal: string;
          customerNote: string | null;
          kitchenNote: string | null;
        }[];
      }[];
      charges: {
        id: string;
        amount: string;
        chargeType: "billing" | "adjustment";
        periodStartDate: string;
        periodEndDate: string;
        dueDate: string | null;
        status: string;
        notes: string | null;
        adjustmentReason: string | null;
        adjustmentSource: string | null;
        allocations: {
          id: string;
          amount: string;
          paymentId: string;
          paymentAmount: string;
          paymentMethod: string;
          paymentStatus: string;
          paidAt: Date | null;
        }[];
      }[];
      availablePayments: {
        id: string;
        amount: string;
        method: string;
        paidAt: Date | null;
        status: string;
        unallocatedAmount: string;
      }[];
    }
  | null;

const defaultFilters: SubscriptionListFilters = {
  billingDue: false,
  createdFrom: "",
  createdTo: "",
  page: 1,
  pageSize: 10,
  q: "",
  startFrom: "",
  startTo: "",
  status: "all",
};

const emptyMetrics: SubscriptionListMetrics = { activeSubscriptions: 0, billingDue: "0" };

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
    billingDue: firstParam(searchParams.billingDue) === "true",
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
    return { status: auth.status, filters, metrics: emptyMetrics, pageCount: 0, subscriptions: [], total: 0 };
  }

  const tenantId = auth.tenantId;
  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);
  const conditions = [eq(subscriptions.tenantId, tenantId), eq(customers.tenantId, tenantId)];

  if (filters.status !== "all") {
    conditions.push(eq(subscriptions.status, filters.status));
  }

  if (filters.billingDue) {
    conditions.push(
      inArray(
        subscriptions.id,
        db
          .select({ subscriptionId: subscriptionCharges.subscriptionId })
          .from(subscriptionCharges)
          .where(and(eq(subscriptionCharges.tenantId, tenantId), or(eq(subscriptionCharges.status, "unpaid"), eq(subscriptionCharges.status, "partial")))),
      ),
    );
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
  const [countRows, metricSubscriptions, billingRows] = await Promise.all([
    db
      .select({ total: count() })
      .from(subscriptions)
      .innerJoin(customers, eq(subscriptions.customerId, customers.id))
      .where(whereClause),
    db
      .select({ status: subscriptions.status })
      .from(subscriptions)
      .where(eq(subscriptions.tenantId, tenantId)),
    db
      .select({ amount: subscriptionCharges.amount, status: subscriptionCharges.status })
      .from(subscriptionCharges)
      .where(eq(subscriptionCharges.tenantId, tenantId)),
  ]);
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
      totalAmount: subscriptions.totalAmount,
      effectivePerServiceAmount: subscriptions.effectivePerServiceAmount,
      scheduledServiceCount: subscriptions.scheduledServiceCount,
      createdAt: subscriptions.createdAt,
      notes: subscriptions.notes,
    })
    .from(subscriptions)
    .innerJoin(customers, eq(subscriptions.customerId, customers.id))
    .where(whereClause)
    .orderBy(desc(subscriptions.createdAt))
    .limit(filters.pageSize)
    .offset(offset);

  const serviceRows =
    rows.length === 0
      ? []
      : await db
          .select({
            subscriptionId: subscriptionServices.subscriptionId,
            sourceType: subscriptionServices.sourceType,
            serviceName: subscriptionServices.serviceName,
            slotName: subscriptionServices.slotName,
          })
          .from(subscriptionServices)
          .where(
            and(
              eq(subscriptionServices.tenantId, tenantId),
              inArray(subscriptionServices.subscriptionId, rows.map((row) => row.id)),
            ),
          )
          .orderBy(asc(subscriptionServices.sortOrder), asc(subscriptionServices.serviceName));
  const chargeRows =
    rows.length === 0
      ? []
      : await db
          .select({ subscriptionId: subscriptionCharges.subscriptionId, status: subscriptionCharges.status })
          .from(subscriptionCharges)
          .where(and(eq(subscriptionCharges.tenantId, tenantId), inArray(subscriptionCharges.subscriptionId, rows.map((row) => row.id))))
          .orderBy(desc(subscriptionCharges.createdAt));
  const today = new Date().toISOString().slice(0, 10);
  const nextServiceRows =
    rows.length === 0
      ? []
      : await db
          .select({ serviceDate: subscriptionServiceLogs.serviceDate, slotName: subscriptionServiceLogs.slotName, subscriptionId: subscriptionServiceLogs.subscriptionId })
          .from(subscriptionServiceLogs)
          .where(and(eq(subscriptionServiceLogs.tenantId, tenantId), inArray(subscriptionServiceLogs.subscriptionId, rows.map((row) => row.id)), eq(subscriptionServiceLogs.status, "scheduled"), gte(subscriptionServiceLogs.serviceDate, today)))
          .orderBy(asc(subscriptionServiceLogs.serviceDate), asc(subscriptionServiceLogs.slotName));
  const servicesBySubscriptionId = new Map<string, typeof serviceRows>();
  const billingStatusBySubscriptionId = new Map<string, "unpaid" | "partial" | "paid" | "cancelled">();
  const nextServiceBySubscriptionId = new Map<string, { serviceDate: string; slotName: string | null }>();

  for (const service of serviceRows) {
    const services = servicesBySubscriptionId.get(service.subscriptionId) ?? [];
    services.push(service);
    servicesBySubscriptionId.set(service.subscriptionId, services);
  }

  for (const charge of chargeRows) {
    if (!billingStatusBySubscriptionId.has(charge.subscriptionId)) billingStatusBySubscriptionId.set(charge.subscriptionId, charge.status);
  }

  for (const service of nextServiceRows) {
    if (!nextServiceBySubscriptionId.has(service.subscriptionId)) nextServiceBySubscriptionId.set(service.subscriptionId, service);
  }

  const metrics = {
    activeSubscriptions: metricSubscriptions.filter((subscription) => subscription.status === "active").length,
    billingDue: String(
      billingRows.reduce(
        (totalDue, charge) => totalDue + (charge.status === "unpaid" || charge.status === "partial" ? Number(charge.amount) : 0),
        0,
      ),
    ),
  };

  return {
    status: "authenticated",
    filters: { ...filters, page },
    metrics,
    pageCount,
    subscriptions: rows.map((row) => {
      const services = servicesBySubscriptionId.get(row.id) ?? [];
      const sourceTypes = Array.from(new Set(services.map((service) => service.sourceType)));

      return {
        ...row,
        serviceCount: services.length,
        serviceSummary:
          services.length === 0
            ? null
            : services.map((service) => [service.serviceName, service.slotName].filter(Boolean).join(" - ")).join(", "),
        sourceSummary: sourceTypes.length === 0 ? null : sourceTypes.join(", "),
        billingStatus: billingStatusBySubscriptionId.get(row.id) ?? null,
        nextServiceDate: nextServiceBySubscriptionId.get(row.id)?.serviceDate ?? null,
        nextServiceSlot: nextServiceBySubscriptionId.get(row.id)?.slotName ?? null,
      };
    }),
    total: totalRows,
  };
}

export type SubscriptionExportRow = {
  billingCycle: SubscriptionBillingCycle;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  endDate: string;
  serviceSummary: string | null;
  startDate: string;
  status: SubscriptionStatus;
  subscriptionNumber: string;
  totalAmount: string;
};

export async function getSubscriptionExportData(
  searchParams: Record<string, string | string[] | undefined>,
): Promise<SubscriptionExportRow[]> {
  const filters = parseSubscriptionFilters(searchParams);

  if (!filters.createdFrom || !filters.createdTo) {
    throw new Error("Choose both a start and end date before exporting subscriptions.");
  }

  const auth = await getAuthenticatedTenant();

  if (auth.status !== "authenticated") {
    throw new Error("You do not have access to export subscriptions.");
  }

  const createdFrom = parseDateStart(filters.createdFrom);
  const createdTo = parseDateEnd(filters.createdTo);

  if (!createdFrom || !createdTo || createdFrom > createdTo) {
    throw new Error("Choose a valid date range before exporting subscriptions.");
  }

  const conditions = [eq(subscriptions.tenantId, auth.tenantId), eq(customers.tenantId, auth.tenantId), gte(subscriptions.createdAt, createdFrom), lte(subscriptions.createdAt, createdTo)];
  if (filters.status !== "all") conditions.push(eq(subscriptions.status, filters.status));
  if (filters.billingDue) {
    conditions.push(
      inArray(
        subscriptions.id,
        db
          .select({ subscriptionId: subscriptionCharges.subscriptionId })
          .from(subscriptionCharges)
          .where(and(eq(subscriptionCharges.tenantId, auth.tenantId), or(eq(subscriptionCharges.status, "unpaid"), eq(subscriptionCharges.status, "partial")))),
      ),
    );
  }
  if (filters.startFrom) conditions.push(gte(subscriptions.startDate, filters.startFrom));
  if (filters.startTo) conditions.push(lte(subscriptions.startDate, filters.startTo));
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    const searchCondition = or(
      ilike(subscriptions.subscriptionNumber, pattern),
      ilike(customers.name, pattern),
      ilike(customers.phone, pattern),
      ilike(customers.phoneNormalized, pattern),
    );
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await db
    .select({
      billingCycle: subscriptions.billingCycle,
      createdAt: subscriptions.createdAt,
      customerName: customers.name,
      customerPhone: customers.phone,
      endDate: subscriptions.endDate,
      id: subscriptions.id,
      startDate: subscriptions.startDate,
      status: subscriptions.status,
      subscriptionNumber: subscriptions.subscriptionNumber,
      totalAmount: subscriptions.totalAmount,
    })
    .from(subscriptions)
    .innerJoin(customers, eq(subscriptions.customerId, customers.id))
    .where(and(...conditions))
    .orderBy(desc(subscriptions.createdAt));
  const services = rows.length === 0 ? [] : await db
    .select({ serviceName: subscriptionServices.serviceName, slotName: subscriptionServices.slotName, subscriptionId: subscriptionServices.subscriptionId })
    .from(subscriptionServices)
    .where(and(eq(subscriptionServices.tenantId, auth.tenantId), inArray(subscriptionServices.subscriptionId, rows.map((row) => row.id))))
    .orderBy(asc(subscriptionServices.sortOrder), asc(subscriptionServices.serviceName));
  const servicesBySubscription = new Map<string, string[]>();

  for (const service of services) {
    const summaries = servicesBySubscription.get(service.subscriptionId) ?? [];
    summaries.push([service.serviceName, service.slotName].filter(Boolean).join(" · "));
    servicesBySubscription.set(service.subscriptionId, summaries);
  }

  return rows.map(({ id, ...subscription }) => ({ ...subscription, serviceSummary: servicesBySubscription.get(id)?.join(", ") ?? null }));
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
  const [customerRows, addressRows, planRows, variantRows, categoryRows, itemRows, menuVariantRows, slots] = await Promise.all([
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
        optionGroups: subscriptionPlans.optionGroups,
      })
      .from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.isActive, true)))
      .orderBy(asc(subscriptionPlans.sortOrder), asc(subscriptionPlans.name)),
    db
      .select({
        id: subscriptionPlanVariants.id,
        planId: subscriptionPlanVariants.planId,
        name: subscriptionPlanVariants.name,
        amount: subscriptionPlanVariants.amount,
        isDefault: subscriptionPlanVariants.isDefault,
      })
      .from(subscriptionPlanVariants)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, subscriptionPlanVariants.planId))
      .where(
        and(
          eq(subscriptionPlanVariants.tenantId, tenantId),
          eq(subscriptionPlans.tenantId, tenantId),
          eq(subscriptionPlans.isActive, true),
        ),
      )
      .orderBy(desc(subscriptionPlanVariants.isDefault), asc(subscriptionPlanVariants.sortOrder), asc(subscriptionPlanVariants.name)),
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
  const variantsByPlanId = new Map<string, SubscriptionPlanVariantOption[]>();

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

  for (const variant of variantRows) {
    const variants = variantsByPlanId.get(variant.planId) ?? [];
    variants.push(variant);
    variantsByPlanId.set(variant.planId, variants);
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
    menuVariants: menuVariantRows,
    plans: planRows.map((plan) => ({
      ...plan,
      optionGroups: plan.optionGroups ?? [],
      variants: variantsByPlanId.get(plan.id) ?? [],
    })),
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
      customerId: subscriptions.customerId,
      customerName: customers.name,
      customerPhone: customers.phone,
      customerWhatsappPhone: customers.whatsappPhone,
      status: subscriptions.status,
      startDate: subscriptions.startDate,
      endDate: subscriptions.endDate,
      billingCycle: subscriptions.billingCycle,
      priceMode: subscriptions.priceMode,
      perServiceAmount: subscriptions.perServiceAmount,
      scheduledServiceCount: subscriptions.scheduledServiceCount,
      calculatedBaseAmount: subscriptions.calculatedBaseAmount,
      overriddenBaseAmount: subscriptions.overriddenBaseAmount,
      finalBaseAmount: subscriptions.finalBaseAmount,
      discountAmount: subscriptions.discountAmount,
      discountedBaseAmount: subscriptions.discountedBaseAmount,
      taxRateSnapshot: subscriptions.taxRateSnapshot,
      taxAmount: subscriptions.taxAmount,
      totalAmount: subscriptions.totalAmount,
      effectivePerServiceAmount: subscriptions.effectivePerServiceAmount,
      billingBreakdown: subscriptions.billingBreakdown,
      notes: subscriptions.notes,
      createdAt: subscriptions.createdAt,
      updatedAt: subscriptions.updatedAt,
    })
    .from(subscriptions)
    .innerJoin(customers, and(eq(customers.tenantId, auth.tenantId), eq(customers.id, subscriptions.customerId)))
    .where(and(eq(subscriptions.tenantId, auth.tenantId), eq(subscriptions.id, subscriptionId)))
    .limit(1);

  if (!row) {
    return null;
  }

  const serviceRows = await db
    .select({
      id: subscriptionServices.id,
      sourceType: subscriptionServices.sourceType,
      planId: subscriptionServices.planId,
      planVariantId: subscriptionServices.planVariantId,
      serviceName: subscriptionServices.serviceName,
      serviceDescription: subscriptionServices.serviceDescription,
      planSnapshot: subscriptionServices.planSnapshot,
      frequency: subscriptionServices.frequency,
      daysOfWeek: subscriptionServices.daysOfWeek,
      fulfillmentMode: subscriptionServices.fulfillmentMode,
      slotId: subscriptionServices.slotId,
      slotName: subscriptionServices.slotName,
      requestedTime: subscriptionServices.requestedTime,
      addressId: subscriptionServices.addressId,
      deliveryAddressSnapshot: subscriptionServices.deliveryAddressSnapshot,
      selectedOptionsSnapshot: subscriptionServices.selectedOptionsSnapshot,
    })
    .from(subscriptionServices)
    .where(and(eq(subscriptionServices.tenantId, auth.tenantId), eq(subscriptionServices.subscriptionId, row.id)))
    .orderBy(asc(subscriptionServices.sortOrder), asc(subscriptionServices.serviceName));
  const itemRows =
    serviceRows.length === 0
      ? []
      : await db
          .select({
            id: subscriptionServiceItems.id,
            subscriptionServiceId: subscriptionServiceItems.subscriptionServiceId,
            menuItemId: subscriptionServiceItems.menuItemId,
            variantId: subscriptionServiceItems.variantId,
            itemName: subscriptionServiceItems.itemName,
            variantName: subscriptionServiceItems.variantName,
            categoryName: subscriptionServiceItems.categoryName,
            quantity: subscriptionServiceItems.quantity,
            pricingUnit: subscriptionServiceItems.pricingUnit,
            unitPrice: subscriptionServiceItems.unitPrice,
            lineTotal: subscriptionServiceItems.lineTotal,
            customerNote: subscriptionServiceItems.customerNote,
            kitchenNote: subscriptionServiceItems.kitchenNote,
          })
          .from(subscriptionServiceItems)
          .where(
            and(
              eq(subscriptionServiceItems.tenantId, auth.tenantId),
              inArray(subscriptionServiceItems.subscriptionServiceId, serviceRows.map((service) => service.id)),
            ),
          )
          .orderBy(asc(subscriptionServiceItems.sortOrder), asc(subscriptionServiceItems.itemName));
  const itemsByServiceId = new Map<string, typeof itemRows>();

  for (const item of itemRows) {
    const items = itemsByServiceId.get(item.subscriptionServiceId) ?? [];
    items.push(item);
    itemsByServiceId.set(item.subscriptionServiceId, items);
  }

  const chargeRows = await db
    .select({
      id: subscriptionCharges.id,
      amount: subscriptionCharges.amount,
      chargeType: subscriptionCharges.chargeType,
      periodStartDate: subscriptionCharges.periodStartDate,
      periodEndDate: subscriptionCharges.periodEndDate,
      dueDate: subscriptionCharges.dueDate,
      status: subscriptionCharges.status,
      notes: subscriptionCharges.notes,
      adjustmentReason: subscriptionCharges.adjustmentReason,
      adjustmentSource: subscriptionCharges.adjustmentSource,
    })
    .from(subscriptionCharges)
    .where(and(eq(subscriptionCharges.tenantId, auth.tenantId), eq(subscriptionCharges.subscriptionId, row.id)))
    .orderBy(desc(subscriptionCharges.periodStartDate));
  const chargeIds = chargeRows.map((charge) => charge.id);
  const chargeAllocationRows =
    chargeIds.length === 0
      ? []
      : await db
          .select({
            id: paymentAllocations.id,
            amount: paymentAllocations.amount,
            paymentId: payments.id,
            paymentAmount: payments.amount,
            paymentMethod: payments.method,
            paymentStatus: payments.status,
            paidAt: payments.paidAt,
            subscriptionChargeId: paymentAllocations.subscriptionChargeId,
          })
          .from(paymentAllocations)
          .innerJoin(payments, and(eq(payments.tenantId, auth.tenantId), eq(payments.id, paymentAllocations.paymentId)))
          .where(and(eq(paymentAllocations.tenantId, auth.tenantId), inArray(paymentAllocations.subscriptionChargeId, chargeIds)))
          .orderBy(desc(paymentAllocations.createdAt));
  const allocationsByChargeId = new Map<string, typeof chargeAllocationRows>();

  for (const allocation of chargeAllocationRows) {
    if (!allocation.subscriptionChargeId) {
      continue;
    }

    const allocations = allocationsByChargeId.get(allocation.subscriptionChargeId) ?? [];
    allocations.push(allocation);
    allocationsByChargeId.set(allocation.subscriptionChargeId, allocations);
  }

  const customerPaymentRows = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      method: payments.method,
      paidAt: payments.paidAt,
      status: payments.status,
    })
    .from(payments)
    .where(and(eq(payments.tenantId, auth.tenantId), eq(payments.customerId, row.customerId)))
    .orderBy(desc(payments.createdAt));
  const paymentIds = customerPaymentRows.map((payment) => payment.id);
  const customerAllocationRows =
    paymentIds.length === 0
      ? []
      : await db
          .select({
            amount: paymentAllocations.amount,
            paymentId: paymentAllocations.paymentId,
          })
          .from(paymentAllocations)
          .where(and(eq(paymentAllocations.tenantId, auth.tenantId), inArray(paymentAllocations.paymentId, paymentIds)));
  const allocatedByPayment = new Map<string, number>();

  for (const allocation of customerAllocationRows) {
    allocatedByPayment.set(allocation.paymentId, (allocatedByPayment.get(allocation.paymentId) ?? 0) + Number(allocation.amount));
  }

  return {
    id: row.id,
    subscriptionNumber: row.subscriptionNumber,
    customerId: row.customerId,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    customerWhatsappPhone: row.customerWhatsappPhone,
    status: row.status,
    startDate: row.startDate,
    endDate: row.endDate,
    billingCycle: row.billingCycle,
    priceMode: row.priceMode,
    perServiceAmount: row.perServiceAmount,
    scheduledServiceCount: row.scheduledServiceCount,
    calculatedBaseAmount: row.calculatedBaseAmount,
    overriddenBaseAmount: row.overriddenBaseAmount,
    finalBaseAmount: row.finalBaseAmount,
    discountAmount: row.discountAmount,
    discountedBaseAmount: row.discountedBaseAmount,
    taxRateSnapshot: row.taxRateSnapshot,
    taxAmount: row.taxAmount,
    totalAmount: row.totalAmount,
    effectivePerServiceAmount: row.effectivePerServiceAmount,
    billingBreakdown: row.billingBreakdown,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    customer: {
      id: row.customerId,
      name: row.customerName,
      phone: row.customerPhone,
      whatsappPhone: row.customerWhatsappPhone,
    },
    services: serviceRows.map((service) => ({
      ...service,
      selectedOptionsSnapshot: service.selectedOptionsSnapshot ?? [],
      deliveryAddressSnapshot: service.deliveryAddressSnapshot as Record<string, unknown> | null,
      items: itemsByServiceId.get(service.id) ?? [],
    })),
    charges: chargeRows.map((charge) => ({
      ...charge,
      allocations: allocationsByChargeId.get(charge.id) ?? [],
    })),
    availablePayments: customerPaymentRows
      .map((payment) => ({
        ...payment,
        unallocatedAmount: (Number(payment.amount) - (allocatedByPayment.get(payment.id) ?? 0)).toFixed(2),
      }))
      .filter((payment) => Number(payment.unallocatedAmount) > 0),
  };
}
