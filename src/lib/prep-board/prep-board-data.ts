import "server-only";

import { and, asc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";

import {
  customers,
  db,
  orderItems,
  orders,
  subscriptionPlanDayMenus,
  subscriptions,
  subscriptionServiceItems,
  subscriptionServiceLogs,
  subscriptionServices,
} from "@/lib/db";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";

export type PrepBoardItem = {
  id: string;
  name: string;
  quantity: string;
  note: string | null;
};

export type PrepBoardRow = {
  id: string;
  kind: "order" | "subscription";
  customerName: string;
  customerPhone: string | null;
  title: string;
  description: string | null;
  serviceId: string | null;
  subscriptionId: string | null;
  status:
    | "scheduled"
    | "served"
    | "skipped"
    | "draft"
    | "confirmed"
    | "in_prep"
    | "ready"
    | "out_for_delivery"
    | "delivered"
    | "cancelled";
  fulfillmentMode: "delivery" | "pickup" | "dine_in";
  slotName: string | null;
  requestedTime: string | null;
  addressText: string | null;
  items: PrepBoardItem[];
};

export type PrepBoardData =
  | {
      status: "authenticated";
      date: string;
      rows: PrepBoardRow[];
    }
  | {
      status: "disabled" | "missing_tenant" | "unauthenticated";
      date: string;
      rows: [];
    };

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeDate(value: string | undefined) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayDate();
}

function utcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function isServiceDueOnDate(
  service: { frequency: "daily" | "weekly" | "monthly" | "custom_days"; daysOfWeek: number[] | null },
  startDate: string,
  targetDate: string,
) {
  if (targetDate.localeCompare(startDate) < 0) {
    return false;
  }

  const start = utcDate(startDate);
  const target = utcDate(targetDate);

  if (service.frequency === "daily") {
    return true;
  }

  if (service.frequency === "weekly") {
    return Math.floor((target.getTime() - start.getTime()) / 86_400_000) % 7 === 0;
  }

  if (service.frequency === "monthly") {
    const preferredDay = start.getUTCDate();
    const targetDay = Math.min(preferredDay, daysInMonth(target.getUTCFullYear(), target.getUTCMonth()));
    return target.getUTCDate() === targetDay;
  }

  return new Set(service.daysOfWeek ?? []).has(target.getUTCDay());
}

function selectedOptionsText(
  options: {
    groupName: string;
    choiceLabel: string;
  }[],
) {
  return options.length === 0 ? null : options.map((option) => `${option.groupName}: ${option.choiceLabel}`).join(", ");
}

function addressText(snapshot: { label?: string; line1: string; city?: string | null; pincode?: string | null } | null) {
  if (!snapshot) {
    return null;
  }

  return [snapshot.label, snapshot.line1, snapshot.city, snapshot.pincode].filter(Boolean).join(", ");
}

function timeSortValue(row: PrepBoardRow) {
  return row.requestedTime ?? row.slotName ?? "";
}

export async function getPrepBoardData(rawDate?: string): Promise<PrepBoardData> {
  const date = normalizeDate(rawDate);
  const access = await getTenantFeatureAccess(featurePolicies.prepBoard);

  if (access.status !== "enabled") {
    return { status: access.status, date, rows: [] };
  }

  const tenantId = access.tenantId;
  const orderRows = await db
    .select({
      id: orders.id,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      status: orders.status,
      fulfillmentMode: orders.fulfillmentMode,
      slotName: orders.slotName,
      requestedTime: orders.requestedTime,
      deliveryAddressSnapshot: orders.deliveryAddressSnapshot,
      orderNumber: orders.orderNumber,
      notes: orders.notes,
    })
    .from(orders)
    .where(
      and(
        eq(orders.tenantId, tenantId),
        eq(orders.scheduledDate, date),
        inArray(orders.status, ["confirmed", "in_prep", "ready", "out_for_delivery"]),
      ),
    )
    .orderBy(asc(orders.slotStartTime), asc(orders.requestedTime), asc(orders.createdAt));
  const orderItemRows =
    orderRows.length === 0
      ? []
      : await db
          .select({
            id: orderItems.id,
            orderId: orderItems.orderId,
            itemName: orderItems.itemName,
            variantName: orderItems.variantName,
            quantity: orderItems.quantity,
            pricingUnit: orderItems.pricingUnit,
            kitchenNote: orderItems.kitchenNote,
          })
          .from(orderItems)
          .where(and(eq(orderItems.tenantId, tenantId), inArray(orderItems.orderId, orderRows.map((order) => order.id))))
          .orderBy(asc(orderItems.itemName));
  const orderItemsByOrderId = new Map<string, typeof orderItemRows>();

  for (const item of orderItemRows) {
    const items = orderItemsByOrderId.get(item.orderId) ?? [];
    items.push(item);
    orderItemsByOrderId.set(item.orderId, items);
  }

  const serviceRows = await db
    .select({
      id: subscriptionServices.id,
      subscriptionId: subscriptionServices.subscriptionId,
      sourceType: subscriptionServices.sourceType,
      planId: subscriptionServices.planId,
      serviceName: subscriptionServices.serviceName,
      serviceDescription: subscriptionServices.serviceDescription,
      frequency: subscriptionServices.frequency,
      daysOfWeek: subscriptionServices.daysOfWeek,
      fulfillmentMode: subscriptionServices.fulfillmentMode,
      slotName: subscriptionServices.slotName,
      requestedTime: subscriptionServices.requestedTime,
      deliveryAddressSnapshot: subscriptionServices.deliveryAddressSnapshot,
      selectedOptionsSnapshot: subscriptionServices.selectedOptionsSnapshot,
      startDate: subscriptions.startDate,
      customerName: customers.name,
      customerPhone: customers.phone,
    })
    .from(subscriptionServices)
    .innerJoin(
      subscriptions,
      and(
        eq(subscriptions.tenantId, tenantId),
        eq(subscriptions.id, subscriptionServices.subscriptionId),
        eq(subscriptions.status, "active"),
        lte(subscriptions.startDate, date),
        or(isNull(subscriptions.endDate), gte(subscriptions.endDate, date)),
      ),
    )
    .innerJoin(customers, and(eq(customers.tenantId, tenantId), eq(customers.id, subscriptions.customerId)))
    .where(eq(subscriptionServices.tenantId, tenantId))
    .orderBy(asc(subscriptionServices.slotStartTime), asc(subscriptionServices.requestedTime), asc(subscriptionServices.sortOrder));
  const dueServices = serviceRows.filter((service) => isServiceDueOnDate(service, service.startDate, date));
  const dueServiceIds = dueServices.map((service) => service.id);
  const [serviceItemRows, serviceLogRows, dayMenuRows] =
    dueServiceIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          db
            .select({
              id: subscriptionServiceItems.id,
              subscriptionServiceId: subscriptionServiceItems.subscriptionServiceId,
              itemName: subscriptionServiceItems.itemName,
              variantName: subscriptionServiceItems.variantName,
              quantity: subscriptionServiceItems.quantity,
              pricingUnit: subscriptionServiceItems.pricingUnit,
              kitchenNote: subscriptionServiceItems.kitchenNote,
            })
            .from(subscriptionServiceItems)
            .where(and(eq(subscriptionServiceItems.tenantId, tenantId), inArray(subscriptionServiceItems.subscriptionServiceId, dueServiceIds)))
            .orderBy(asc(subscriptionServiceItems.sortOrder), asc(subscriptionServiceItems.itemName)),
          db
            .select({
              subscriptionServiceId: subscriptionServiceLogs.subscriptionServiceId,
              status: subscriptionServiceLogs.status,
            })
            .from(subscriptionServiceLogs)
            .where(
              and(
                eq(subscriptionServiceLogs.tenantId, tenantId),
                eq(subscriptionServiceLogs.serviceDate, date),
                inArray(subscriptionServiceLogs.subscriptionServiceId, dueServiceIds),
              ),
            ),
          db
            .select({
              planId: subscriptionPlanDayMenus.planId,
              title: subscriptionPlanDayMenus.title,
              menuText: subscriptionPlanDayMenus.menuText,
            })
            .from(subscriptionPlanDayMenus)
            .where(
              and(
                eq(subscriptionPlanDayMenus.tenantId, tenantId),
                eq(subscriptionPlanDayMenus.dayOfWeek, utcDate(date).getUTCDay()),
                eq(subscriptionPlanDayMenus.isPublished, true),
              ),
            )
            .orderBy(asc(subscriptionPlanDayMenus.sortOrder)),
        ]);
  const serviceItemsByServiceId = new Map<string, typeof serviceItemRows>();
  const serviceStatusByServiceId = new Map(serviceLogRows.map((log) => [log.subscriptionServiceId, log.status]));
  const dayMenuByPlanId = new Map(dayMenuRows.map((menu) => [menu.planId, menu]));

  for (const item of serviceItemRows) {
    const items = serviceItemsByServiceId.get(item.subscriptionServiceId) ?? [];
    items.push(item);
    serviceItemsByServiceId.set(item.subscriptionServiceId, items);
  }

  const rows: PrepBoardRow[] = [
    ...orderRows.map((order): PrepBoardRow => ({
      id: `order-${order.id}`,
      kind: "order",
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      title: order.orderNumber,
      description: order.notes,
      serviceId: null,
      subscriptionId: null,
      status: order.status,
      fulfillmentMode: order.fulfillmentMode,
      slotName: order.slotName,
      requestedTime: order.requestedTime,
      addressText: addressText(order.deliveryAddressSnapshot),
      items: (orderItemsByOrderId.get(order.id) ?? []).map((item) => ({
        id: item.id,
        name: item.variantName ? `${item.itemName} - ${item.variantName}` : item.itemName,
        quantity: `${item.quantity} ${item.pricingUnit}`,
        note: item.kitchenNote,
      })),
    })),
    ...dueServices.map((service): PrepBoardRow => {
      const dayMenu = service.planId ? dayMenuByPlanId.get(service.planId) : null;
      const optionText = selectedOptionsText(service.selectedOptionsSnapshot);

      return {
        id: `subscription-${service.id}`,
        kind: "subscription",
        customerName: service.customerName,
        customerPhone: service.customerPhone,
        title: dayMenu?.title ?? service.serviceName,
        description: dayMenu?.menuText ?? optionText ?? service.serviceDescription,
        serviceId: service.id,
        subscriptionId: service.subscriptionId,
        status: serviceStatusByServiceId.get(service.id) ?? "scheduled",
        fulfillmentMode: service.fulfillmentMode,
        slotName: service.slotName,
        requestedTime: service.requestedTime,
        addressText: addressText(service.deliveryAddressSnapshot),
        items: (serviceItemsByServiceId.get(service.id) ?? []).map((item) => ({
          id: item.id,
          name: item.variantName ? `${item.itemName} - ${item.variantName}` : item.itemName,
          quantity: `${item.quantity} ${item.pricingUnit}`,
          note: item.kitchenNote,
        })),
      };
    }),
  ].sort((left, right) => timeSortValue(left).localeCompare(timeSortValue(right)));

  return { status: "authenticated", date, rows };
}
