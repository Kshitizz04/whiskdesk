import "server-only";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { featurePolicies, isTenantFeaturePolicyEnabled, type TenantFeaturePolicy } from "@/lib/features/tenant-features";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type TenantFeatureAccess =
  | { status: "enabled"; tenantId: string }
  | { status: "disabled"; tenantId: string }
  | { status: "missing_tenant" | "unauthenticated"; tenantId: null };

export async function getTenantFeatureAccess(
  policy: TenantFeaturePolicy,
): Promise<TenantFeatureAccess> {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", tenantId: null };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", tenantId: null };
  }

  const tenantId = getCurrentTenantId(user);

  if (!isTenantFeaturePolicyEnabled(tenant.settings, policy)) {
    return { status: "disabled", tenantId };
  }

  return { status: "enabled", tenantId };
}

export async function assertTenantFeatureAccess(policy: TenantFeaturePolicy, message: string): Promise<string> {
  const access = await getTenantFeatureAccess(policy);

  if (access.status === "unauthenticated") {
    throw new Error("You must be signed in.");
  }

  if (access.status === "missing_tenant") {
    throw new Error("Tenant profile is missing.");
  }

  if (access.status === "disabled") {
    throw new Error(message);
  }

  if (access.status === "enabled") {
    return access.tenantId;
  }

  throw new Error(message);
}

export async function assertRegularOrdersEnabled() {
  return assertTenantFeatureAccess(
    featurePolicies.orders,
    "Regular orders are disabled for this workspace.",
  );
}
