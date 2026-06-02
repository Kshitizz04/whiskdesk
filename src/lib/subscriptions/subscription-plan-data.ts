import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import {
  db,
  subscriptionPlanComponents,
  subscriptionPlanDayMenus,
  subscriptionPlans,
} from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type SubscriptionPlanComponentDto = {
  id: string;
  name: string;
  notes: string | null;
  planId: string;
  quantity: string | null;
  sortOrder: number;
  unit: string | null;
};

export type SubscriptionPlanDayMenuDto = {
  id: string;
  dayOfWeek: number;
  isPublished: boolean;
  menuText: string;
  planId: string;
  serviceLabel: string | null;
  sortOrder: number;
  title: string | null;
};

export type SubscriptionPlanDto = {
  id: string;
  baseCycleAmount: string | null;
  components: SubscriptionPlanComponentDto[];
  dayMenus: SubscriptionPlanDayMenuDto[];
  description: string | null;
  isActive: boolean;
  name: string;
  sortOrder: number;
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
  const [planRows, componentRows, dayMenuRows] = await Promise.all([
    db
      .select({
        id: subscriptionPlans.id,
        baseCycleAmount: subscriptionPlans.baseCycleAmount,
        description: subscriptionPlans.description,
        isActive: subscriptionPlans.isActive,
        name: subscriptionPlans.name,
        sortOrder: subscriptionPlans.sortOrder,
      })
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.tenantId, tenantId))
      .orderBy(asc(subscriptionPlans.sortOrder), asc(subscriptionPlans.name)),
    db
      .select({
        id: subscriptionPlanComponents.id,
        name: subscriptionPlanComponents.name,
        notes: subscriptionPlanComponents.notes,
        planId: subscriptionPlanComponents.planId,
        quantity: subscriptionPlanComponents.quantity,
        sortOrder: subscriptionPlanComponents.sortOrder,
        unit: subscriptionPlanComponents.unit,
      })
      .from(subscriptionPlanComponents)
      .where(eq(subscriptionPlanComponents.tenantId, tenantId))
      .orderBy(asc(subscriptionPlanComponents.sortOrder), asc(subscriptionPlanComponents.name)),
    db
      .select({
        id: subscriptionPlanDayMenus.id,
        dayOfWeek: subscriptionPlanDayMenus.dayOfWeek,
        isPublished: subscriptionPlanDayMenus.isPublished,
        menuText: subscriptionPlanDayMenus.menuText,
        planId: subscriptionPlanDayMenus.planId,
        serviceLabel: subscriptionPlanDayMenus.serviceLabel,
        sortOrder: subscriptionPlanDayMenus.sortOrder,
        title: subscriptionPlanDayMenus.title,
      })
      .from(subscriptionPlanDayMenus)
      .where(eq(subscriptionPlanDayMenus.tenantId, tenantId))
      .orderBy(
        asc(subscriptionPlanDayMenus.dayOfWeek),
        asc(subscriptionPlanDayMenus.sortOrder),
        asc(subscriptionPlanDayMenus.serviceLabel),
      ),
  ]);

  const componentsByPlanId = new Map<string, SubscriptionPlanComponentDto[]>();
  const dayMenusByPlanId = new Map<string, SubscriptionPlanDayMenuDto[]>();

  for (const component of componentRows) {
    const components = componentsByPlanId.get(component.planId) ?? [];
    components.push(component);
    componentsByPlanId.set(component.planId, components);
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
      components: componentsByPlanId.get(plan.id) ?? [],
      dayMenus: dayMenusByPlanId.get(plan.id) ?? [],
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
