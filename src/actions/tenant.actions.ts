"use server";

import { getCurrentUser } from "@/lib/auth/session";
import { ensureTenantForUser, type TenantInfo } from "@/lib/tenants/ensure-tenant";

export type { TenantInfo };

export type TenantInfoResult =
  | { status: "authenticated"; tenant: TenantInfo }
  | { status: "unauthenticated"; tenant: null }
  | { status: "missing_tenant"; tenant: null };

export async function getTenantInfo(): Promise<TenantInfoResult> {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", tenant: null };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", tenant: null };
  }

  return { status: "authenticated", tenant };
}
