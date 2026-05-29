import "server-only";

import type { User } from "@supabase/supabase-js";
import { eq } from "drizzle-orm";

import { db, tenants } from "@/lib/db";
import { getCurrentTenantId } from "@/lib/auth/session";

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
    .select(tenantSelection)
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  return tenant ? toTenantInfo(tenant) : null;
}

export async function ensureTenantForUser(user: User, fallback?: TenantProfileFallback) {
  const tenantId = getCurrentTenantId(user);
  const existingTenant = await getTenantById(tenantId);

  if (existingTenant) {
    return existingTenant;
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

  return getTenantById(tenantId);
}
