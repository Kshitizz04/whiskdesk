import "server-only";

import type { User } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";

import { db, tenantSettings, tenants } from "@/lib/db";
import { getCurrentTenantId } from "@/lib/auth/session";
import { defaultTenantFeatureSettings } from "@/lib/features/tenant-features";

export type TenantInfo = {
  tenantId: string;
  businessName: string;
  businessImageUrl: string | null;
  ownerName: string;
  email: string;
  phone: string;
  plan: "free" | "pro";
  planExpiresAt: string | null;
  orderCountMtd: number;
  wabaConnected: boolean;
  settings: {
    allowDelivery: boolean;
    allowPickup: boolean;
    allowDineIn: boolean;
    enableRegularOrders: boolean;
    enableRecurringProducts: boolean;
    enableSubscriptionPlans: boolean;
    defaultFulfillmentMode: "delivery" | "pickup" | "dine_in";
    timezone: string;
    currency: string;
  };
};

export type TenantProfileFallback = {
  businessName?: string;
  ownerName?: string;
  email?: string;
  phone?: string;
};

const tenantSelection = {
  tenantId: tenants.id,
  businessName: tenants.businessName,
  businessImageUrl: tenants.businessImageUrl,
  ownerName: tenants.ownerName,
  email: tenants.email,
  phone: tenants.phone,
  plan: tenants.plan,
  planExpiresAt: tenants.planExpiresAt,
  orderCountMtd: tenants.orderCountMtd,
  wabaConnectedAt: tenants.wabaConnectedAt,
};

type TenantRow = {
  tenantId: string;
  businessName: string;
  businessImageUrl: string | null;
  ownerName: string;
  email: string;
  phone: string;
  plan: "free" | "pro";
  planExpiresAt: Date | null;
  orderCountMtd: number;
  wabaConnectedAt: Date | null;
  allowDelivery: boolean | null;
  allowPickup: boolean | null;
  allowDineIn: boolean | null;
  enableRegularOrders: boolean | null;
  enableRecurringProducts: boolean | null;
  enableSubscriptionPlans: boolean | null;
  defaultFulfillmentMode: "delivery" | "pickup" | "dine_in" | null;
  timezone: string | null;
  currency: string | null;
};

function toTenantInfo(tenant: TenantRow): TenantInfo {
  return {
    tenantId: tenant.tenantId,
    businessName: tenant.businessName,
    businessImageUrl: tenant.businessImageUrl,
    ownerName: tenant.ownerName,
    email: tenant.email,
    phone: tenant.phone,
    plan: tenant.plan,
    planExpiresAt: tenant.planExpiresAt?.toISOString() ?? null,
    orderCountMtd: tenant.orderCountMtd,
    wabaConnected: tenant.wabaConnectedAt !== null,
    settings: {
      allowDelivery: tenant.allowDelivery ?? true,
      allowPickup: tenant.allowPickup ?? true,
      allowDineIn: tenant.allowDineIn ?? false,
      enableRegularOrders: tenant.enableRegularOrders ?? defaultTenantFeatureSettings.enableRegularOrders,
      enableRecurringProducts:
        tenant.enableRecurringProducts ?? defaultTenantFeatureSettings.enableRecurringProducts,
      enableSubscriptionPlans:
        tenant.enableSubscriptionPlans ?? defaultTenantFeatureSettings.enableSubscriptionPlans,
      defaultFulfillmentMode: tenant.defaultFulfillmentMode ?? "delivery",
      timezone: tenant.timezone ?? "Asia/Kolkata",
      currency: tenant.currency ?? "INR",
    },
  };
}

function metadataString(user: User, key: string) {
  const value = user.user_metadata?.[key];
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function profileFromUser(user: User, fallback?: TenantProfileFallback) {
  const businessName =
    fallback?.businessName ??
    metadataString(user, "business_name") ??
    metadataString(user, "businessName");
  const ownerName =
    fallback?.ownerName ??
    metadataString(user, "owner_name") ??
    metadataString(user, "ownerName") ??
    metadataString(user, "name");
  const email = fallback?.email ?? user.email;
  const phone = fallback?.phone ?? metadataString(user, "phone");

  if (!businessName || !ownerName || !email || !phone) {
    return null;
  }

  return { businessName, ownerName, email, phone };
}

export async function getTenantById(tenantId: string) {
  const [tenant] = await db
    .select({
      ...tenantSelection,
      allowDelivery: tenantSettings.allowDelivery,
      allowPickup: tenantSettings.allowPickup,
      allowDineIn: tenantSettings.allowDineIn,
      enableRegularOrders: tenantSettings.enableRegularOrders,
      enableRecurringProducts: tenantSettings.enableRecurringProducts,
      enableSubscriptionPlans: tenantSettings.enableSubscriptionPlans,
      defaultFulfillmentMode: tenantSettings.defaultFulfillmentMode,
      timezone: tenantSettings.timezone,
      currency: tenantSettings.currency,
    })
    .from(tenants)
    .leftJoin(tenantSettings, eq(tenantSettings.tenantId, tenants.id))
    .where(eq(tenants.id, tenantId))
    .limit(1);

  return tenant ? toTenantInfo(tenant) : null;
}

async function ensureTenantSettingsRow(tenantId: string) {
  await db
    .insert(tenantSettings)
    .values({ tenantId })
    .onConflictDoNothing({ target: tenantSettings.tenantId });
}

export async function ensureTenantForUser(user: User, fallback?: TenantProfileFallback) {
  const tenantId = getCurrentTenantId(user);
  const existingTenant = await getTenantById(tenantId);

  if (existingTenant) {
    await ensureTenantSettingsRow(tenantId);
    return getTenantById(tenantId);
  }

  const profile = profileFromUser(user, fallback);

  if (!profile) {
    return null;
  }

  await db
    .insert(tenants)
    .values({
      id: tenantId,
      businessName: profile.businessName,
      ownerName: profile.ownerName,
      email: profile.email,
      phone: profile.phone,
    })
    .onConflictDoNothing({ target: tenants.id });

  await ensureTenantSettingsRow(tenantId);

  return getTenantById(tenantId);
}
