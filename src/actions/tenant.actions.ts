"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { getCurrentUser } from "@/lib/auth/session";
import { db, tenantSettings } from "@/lib/db";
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

export type TenantFeatureSettingsFormState = {
  message: string;
  settings?: TenantInfo["settings"];
  success?: boolean;
};

export async function updateTenantFeatureSettings(
  _prevState: TenantFeatureSettingsFormState,
  formData: FormData,
): Promise<TenantFeatureSettingsFormState> {
  const user = await getCurrentUser();

  if (!user) {
    return { message: "Sign in to update workspace features." };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { message: "Tenant profile is missing." };
  }

  const settings = {
    ...tenant.settings,
    enableRegularOrders: formData.has("enableRegularOrders"),
    enableRecurringProducts: formData.has("enableRecurringProducts"),
    enableSubscriptionPlans: formData.has("enableSubscriptionPlans"),
  };

  await db
    .update(tenantSettings)
    .set({
      ...settings,
      updatedAt: new Date(),
    })
    .where(eq(tenantSettings.tenantId, tenant.tenantId));

  revalidatePath("/dashboard");
  revalidatePath("/orders");
  revalidatePath("/prep-board");
  revalidatePath("/subscriptions");
  revalidatePath("/organisation");
  revalidatePath("/organisation/profile");

  return {
    message: "Workspace features updated.",
    settings,
    success: true,
  };
}
