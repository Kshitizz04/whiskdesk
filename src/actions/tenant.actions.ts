"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { actionErrorMessage, parseActionInput } from "@/lib/actions/errors";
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

export type TenantSettingsFormState = {
  message: string;
  success?: boolean;
  submittedAt?: number;
  tenant?: TenantInfo;
};

const fulfillmentModeSchema = z.enum(["delivery", "pickup", "dine_in"]);
const taxModeSchema = z.enum(["none", "gst_regular", "composition"]);

const optionalTextSchema = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null));

const optionalTaxRateSchema = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .refine(
    (value) => value === null || /^\d{1,3}(\.\d{1,2})?$/.test(value),
    "Default tax rate must use up to 2 decimal places.",
  )
  .refine((value) => value === null || Number(value) <= 100, "Default tax rate cannot exceed 100.");

const tenantSettingsInputSchema = z
  .object({
    allowDelivery: z.boolean(),
    allowPickup: z.boolean(),
    allowDineIn: z.boolean(),
    enableRegularOrders: z.boolean(),
    enableRecurringProducts: z.boolean(),
    enableSubscriptionPlans: z.boolean(),
    defaultFulfillmentMode: fulfillmentModeSchema,
    gstin: optionalTextSchema,
    fssaiLicenseNumber: optionalTextSchema,
    taxMode: taxModeSchema,
    defaultTaxRate: optionalTaxRateSchema,
  })
  .superRefine((input, ctx) => {
    if (!input.allowDelivery && !input.allowPickup && !input.allowDineIn) {
      ctx.addIssue({
        code: "custom",
        message: "Enable at least one fulfillment mode.",
        path: ["allowDelivery"],
      });
    }

    const modeEnabled =
      (input.defaultFulfillmentMode === "delivery" && input.allowDelivery) ||
      (input.defaultFulfillmentMode === "pickup" && input.allowPickup) ||
      (input.defaultFulfillmentMode === "dine_in" && input.allowDineIn);

    if (!modeEnabled) {
      ctx.addIssue({
        code: "custom",
        message: "Default fulfillment mode must be enabled.",
        path: ["defaultFulfillmentMode"],
      });
    }
  });

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function tenantSettingsInputFromFormData(formData: FormData) {
  return {
    allowDelivery: formData.has("allowDelivery"),
    allowPickup: formData.has("allowPickup"),
    allowDineIn: formData.has("allowDineIn"),
    enableRegularOrders: formData.has("enableRegularOrders"),
    enableRecurringProducts: formData.has("enableRecurringProducts"),
    enableSubscriptionPlans: formData.has("enableSubscriptionPlans"),
    defaultFulfillmentMode: getFormString(formData, "defaultFulfillmentMode"),
    gstin: getFormString(formData, "gstin"),
    fssaiLicenseNumber: getFormString(formData, "fssaiLicenseNumber"),
    taxMode: getFormString(formData, "taxMode"),
    defaultTaxRate: getFormString(formData, "defaultTaxRate"),
  };
}

function revalidateTenantPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/orders");
  revalidatePath("/prep-board");
  revalidatePath("/subscriptions");
  revalidatePath("/organisation");
  revalidatePath("/organisation/profile");
  revalidatePath("/organisation/settings");
  revalidatePath("/organisation/subscriptions");
}

export async function updateTenantSettings(
  _prevState: TenantSettingsFormState,
  formData: FormData,
): Promise<TenantSettingsFormState> {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { message: "Sign in to update settings.", submittedAt: Date.now() };
    }

    const tenant = await ensureTenantForUser(user);

    if (!tenant) {
      return { message: "Tenant profile is missing.", submittedAt: Date.now() };
    }

    const data = parseActionInput(tenantSettingsInputSchema, tenantSettingsInputFromFormData(formData));

    await db
      .update(tenantSettings)
      .set({
        allowDelivery: data.allowDelivery,
        allowPickup: data.allowPickup,
        allowDineIn: data.allowDineIn,
        enableRegularOrders: data.enableRegularOrders,
        enableRecurringProducts: data.enableRecurringProducts,
        enableSubscriptionPlans: data.enableSubscriptionPlans,
        defaultFulfillmentMode: data.defaultFulfillmentMode,
        gstin: data.gstin,
        fssaiLicenseNumber: data.fssaiLicenseNumber,
        taxMode: data.taxMode,
        defaultTaxRate: data.defaultTaxRate,
        updatedAt: new Date(),
      })
      .where(eq(tenantSettings.tenantId, tenant.tenantId));

    revalidateTenantPaths();

    const updatedTenant = await ensureTenantForUser(user);

    return {
      message: "Settings saved.",
      success: true,
      submittedAt: Date.now(),
      tenant: updatedTenant ?? undefined,
    };
  } catch (error) {
    return {
      message: actionErrorMessage(error, "Settings could not be saved."),
      submittedAt: Date.now(),
    };
  }
}
