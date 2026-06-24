"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db, orders, subscriptionServiceLogs, subscriptionServices } from "@/lib/db";
import { featurePolicies } from "@/lib/features/tenant-features";
import { assertTenantFeatureAccess } from "@/lib/features/tenant-feature-access";

const updateSubscriptionPrepStatusInputSchema = z.object({
  serviceDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Service date must use YYYY-MM-DD format."),
  subscriptionId: z.string().uuid(),
  subscriptionServiceId: z.string().uuid(),
  status: z.enum(["scheduled", "served", "skipped", "cancelled"]),
});

const updateOrderPrepStatusInputSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum(["draft", "confirmed", "in_prep", "ready", "out_for_delivery", "delivered", "cancelled"]),
});

export type UpdateSubscriptionPrepStatusInput = z.input<typeof updateSubscriptionPrepStatusInputSchema>;
export type UpdateOrderPrepStatusInput = z.input<typeof updateOrderPrepStatusInputSchema>;

export async function updateOrderPrepStatus(input: UpdateOrderPrepStatusInput) {
  const tenantId = await assertTenantFeatureAccess(featurePolicies.prepBoard, "Prep board is disabled for this workspace.");
  const data = updateOrderPrepStatusInputSchema.parse(input);

  const [order] = await db
    .update(orders)
    .set({ status: data.status, updatedAt: new Date() })
    .where(and(eq(orders.tenantId, tenantId), eq(orders.id, data.orderId)))
    .returning({ id: orders.id });

  if (!order) {
    throw new Error("Order was not found for this tenant.");
  }

  revalidatePath("/prep-board");
  revalidatePath(`/orders/${order.id}`);
  revalidatePath("/orders");

  return { id: order.id };
}

export async function updateSubscriptionPrepStatus(input: UpdateSubscriptionPrepStatusInput) {
  const tenantId = await assertTenantFeatureAccess(featurePolicies.prepBoard, "Prep board is disabled for this workspace.");
  const data = updateSubscriptionPrepStatusInputSchema.parse(input);

  const [service] = await db
    .select({
      id: subscriptionServices.id,
      slotId: subscriptionServices.slotId,
      slotName: subscriptionServices.slotName,
      slotStartTime: subscriptionServices.slotStartTime,
      slotEndTime: subscriptionServices.slotEndTime,
      requestedTime: subscriptionServices.requestedTime,
    })
    .from(subscriptionServices)
    .where(
      and(
        eq(subscriptionServices.tenantId, tenantId),
        eq(subscriptionServices.id, data.subscriptionServiceId),
        eq(subscriptionServices.subscriptionId, data.subscriptionId),
      ),
    )
    .limit(1);

  if (!service) {
    throw new Error("Subscription service was not found for this tenant.");
  }

  if (data.status === "scheduled") {
    await db
      .delete(subscriptionServiceLogs)
      .where(
        and(
          eq(subscriptionServiceLogs.tenantId, tenantId),
          eq(subscriptionServiceLogs.subscriptionServiceId, data.subscriptionServiceId),
          eq(subscriptionServiceLogs.serviceDate, data.serviceDate),
        ),
      );
    revalidatePath("/prep-board");
    return { id: data.subscriptionServiceId };
  }

  const [log] = await db
    .insert(subscriptionServiceLogs)
    .values({
      tenantId,
      subscriptionId: data.subscriptionId,
      subscriptionServiceId: data.subscriptionServiceId,
      serviceDate: data.serviceDate,
      status: data.status,
      slotId: service.slotId,
      slotName: service.slotName,
      slotStartTime: service.slotStartTime,
      slotEndTime: service.slotEndTime,
      requestedTime: service.requestedTime,
      servedAt: data.status === "served" ? new Date() : null,
    })
    .onConflictDoUpdate({
      target: [subscriptionServiceLogs.subscriptionServiceId, subscriptionServiceLogs.serviceDate],
      set: {
        status: data.status,
        slotId: service.slotId,
        slotName: service.slotName,
        slotStartTime: service.slotStartTime,
        slotEndTime: service.slotEndTime,
        requestedTime: service.requestedTime,
        servedAt: data.status === "served" ? new Date() : null,
        updatedAt: new Date(),
      },
    })
    .returning({ id: subscriptionServiceLogs.id });

  revalidatePath("/prep-board");
  return { id: log.id };
}
