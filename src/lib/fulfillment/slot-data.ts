import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { getCurrentTenantId, getCurrentUser } from "@/lib/auth/session";
import { db, fulfillmentSlots } from "@/lib/db";
import { ensureTenantForUser } from "@/lib/tenants/ensure-tenant";

export type FulfillmentSlotDto = {
  endTime: string;
  id: string;
  isActive: boolean;
  name: string;
  sortOrder: number;
  startTime: string;
};

export type FulfillmentSlotManagementData =
  | { status: "authenticated"; slots: FulfillmentSlotDto[] }
  | { status: "missing_tenant" | "unauthenticated"; slots: [] };

export async function getFulfillmentSlotManagementData(): Promise<FulfillmentSlotManagementData> {
  const user = await getCurrentUser();

  if (!user) {
    return { status: "unauthenticated", slots: [] };
  }

  const tenant = await ensureTenantForUser(user);

  if (!tenant) {
    return { status: "missing_tenant", slots: [] };
  }

  const tenantId = getCurrentTenantId(user);
  const slots = await db
    .select({
      endTime: fulfillmentSlots.endTime,
      id: fulfillmentSlots.id,
      isActive: fulfillmentSlots.isActive,
      name: fulfillmentSlots.name,
      sortOrder: fulfillmentSlots.sortOrder,
      startTime: fulfillmentSlots.startTime,
    })
    .from(fulfillmentSlots)
    .where(and(eq(fulfillmentSlots.tenantId, tenantId)))
    .orderBy(asc(fulfillmentSlots.sortOrder), asc(fulfillmentSlots.startTime), asc(fulfillmentSlots.name));

  return { status: "authenticated", slots };
}
