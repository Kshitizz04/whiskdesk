import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  db,
  subscriptionPlanDayMenus,
  subscriptionPlanVariants,
  subscriptionPlans,
  type SubscriptionPlanOptionGroup,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type SubscriptionPlanVariantDto = {
  id: string;
  amount: string;
  isDefault: boolean;
  name: string;
  notes: string | null;
  planId: string;
  sortOrder: number;
};

export type SubscriptionPlanDayMenuDto = {
  id: string;
  dayOfWeek: number;
  isPublished: boolean;
  menuText: string;
  planId: string;
  sortOrder: number;
  title: string | null;
};

export type SubscriptionPlanDto = {
  id: string;
  dayMenus: SubscriptionPlanDayMenuDto[];
  description: string | null;
  isActive: boolean;
  name: string;
  optionGroups: SubscriptionPlanOptionGroup[];
  sortOrder: number;
  variants: SubscriptionPlanVariantDto[];
};

export type SubscriptionPlanManagementData =
  | {
      status: "authenticated";
      plans: SubscriptionPlanDto[];
    }
  | {
      status: "feature_disabled" | "missing_tenant" | "unauthenticated";
      plans: [];
    };

export async function getSubscriptionPlanManagementData(): Promise<SubscriptionPlanManagementData> {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", plans: [] };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", plans: [] };
  }

  if (!tenant.settings.enableSubscriptionPlans) {
    return { status: "feature_disabled", plans: [] };
  }

  const tenantId = getCurrentTenantId(user);
  const [planRows, variantRows, dayMenuRows] = await Promise.all([
    db
      .select({
        id: subscriptionPlans.id,
        description: subscriptionPlans.description,
        isActive: subscriptionPlans.isActive,
        name: subscriptionPlans.name,
        optionGroups: subscriptionPlans.optionGroups,
        sortOrder: subscriptionPlans.sortOrder,
      })
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.tenantId, tenantId))
      .orderBy(asc(subscriptionPlans.sortOrder), asc(subscriptionPlans.name)),
    db
      .select({
        id: subscriptionPlanVariants.id,
        amount: subscriptionPlanVariants.amount,
        isDefault: subscriptionPlanVariants.isDefault,
        name: subscriptionPlanVariants.name,
        notes: subscriptionPlanVariants.notes,
        planId: subscriptionPlanVariants.planId,
        sortOrder: subscriptionPlanVariants.sortOrder,
      })
      .from(subscriptionPlanVariants)
      .where(eq(subscriptionPlanVariants.tenantId, tenantId))
      .orderBy(desc(subscriptionPlanVariants.isDefault), asc(subscriptionPlanVariants.sortOrder), asc(subscriptionPlanVariants.name)),
    db
      .select({
        id: subscriptionPlanDayMenus.id,
        dayOfWeek: subscriptionPlanDayMenus.dayOfWeek,
        isPublished: subscriptionPlanDayMenus.isPublished,
        menuText: subscriptionPlanDayMenus.menuText,
        planId: subscriptionPlanDayMenus.planId,
        sortOrder: subscriptionPlanDayMenus.sortOrder,
        title: subscriptionPlanDayMenus.title,
      })
      .from(subscriptionPlanDayMenus)
      .where(eq(subscriptionPlanDayMenus.tenantId, tenantId))
      .orderBy(
        asc(subscriptionPlanDayMenus.dayOfWeek),
        asc(subscriptionPlanDayMenus.sortOrder),
        asc(subscriptionPlanDayMenus.title),
      ),
  ]);

  const variantsByPlanId = new Map<string, SubscriptionPlanVariantDto[]>();
  const dayMenusByPlanId = new Map<string, SubscriptionPlanDayMenuDto[]>();

  for (const variant of variantRows) {
    const variants = variantsByPlanId.get(variant.planId) ?? [];
    variants.push(variant);
    variantsByPlanId.set(variant.planId, variants);
  }

  for (const dayMenu of dayMenuRows) {
    const dayMenus = dayMenusByPlanId.get(dayMenu.planId) ?? [];
    dayMenus.push(dayMenu);
    dayMenusByPlanId.set(dayMenu.planId, dayMenus);
  }

  return {
    status: "authenticated",
    plans: planRows.map((plan) => ({
      ...plan,
      dayMenus: dayMenusByPlanId.get(plan.id) ?? [],
      optionGroups: plan.optionGroups ?? [],
      variants: variantsByPlanId.get(plan.id) ?? [],
    })),
  };
}

export async function assertTenantSubscriptionPlan(tenantId: string, planId: string) {
  const [plan] = await db
    .select({ id: subscriptionPlans.id })
    .from(subscriptionPlans)
    .where(and(eq(subscriptionPlans.tenantId, tenantId), eq(subscriptionPlans.id, planId)))
    .limit(1);

  if (!plan) {
    throw new Error("Subscription plan was not found for this tenant.");
  }

  return plan.id;
}

export async function assertTenantSubscriptionPlanVariant(tenantId: string, planId: string, variantId: string) {
  const [variant] = await db
    .select({ id: subscriptionPlanVariants.id })
    .from(subscriptionPlanVariants)
    .where(
      and(
        eq(subscriptionPlanVariants.tenantId, tenantId),
        eq(subscriptionPlanVariants.planId, planId),
        eq(subscriptionPlanVariants.id, variantId),
      ),
    )
    .limit(1);

  if (!variant) {
    throw new Error("Plan variant was not found for this tenant.");
  }

  return variant.id;
}
