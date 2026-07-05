import "server-only";

import { and, asc, eq, gte, inArray, isNull, lt, lte, or } from "drizzle-orm";

import {
  customers,
  db,
  fulfillmentSlots,
  menuItems,
  orderItems,
  orders,
  paymentAllocations,
  payments,
  subscriptionCharges,
  subscriptionPauses,
  subscriptionPlanDayMenus,
  subscriptions,
  subscriptionServiceItems,
  subscriptionServiceLogs,
  subscriptionServices,
  tenantSettings,
} from "@/lib/db";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";

export type PrepBoardStatus =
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

export type PrepBoardPaymentStatus = "unpaid" | "partial" | "paid" | "refunded" | "cancelled";

export type PrepBoardSlotOption = {
  endTime: string;
  id: string;
  name: string;
  startTime: string;
};

export type PrepBoardPayment = {
  allocatedAmount: string;
  quickPayDisabledReason: string | null;
  remainingAmount: string;
  status: PrepBoardPaymentStatus;
  successfulAmount: string;
  targetId: string | null;
  targetKind: "order" | "subscriptionCharge" | null;
  totalAmount: string;
};

export type PrepBoardItem = {
  customerNote: string | null;
  id: string;
  kitchenNote: string | null;
  name: string;
  optionsText: string | null;
  prepTimeMinutes: number | null;
  quantity: string;
};

export type PrepBoardRow = {
  addressText: string | null;
  createdAt: string;
  customerName: string;
  customerPhone: string | null;
  description: string | null;
  entityId: string;
  fulfillmentMode: "delivery" | "pickup" | "dine_in";
  fulfillmentTime: string | null;
  fulfillmentTimeSource: "created" | "missing" | "requested" | "slot";
  hasNotes: boolean;
  href: string;
  id: string;
  items: PrepBoardItem[];
  kind: "order" | "subscription";
  payment: PrepBoardPayment | null;
  prepStartTime: string | null;
  prepTimeMinutes: number | null;
  section: "active" | "completed";
  serviceId: string | null;
  slotEndTime: string | null;
  slotId: string | null;
  slotName: string | null;
  slotStartTime: string | null;
  source: "manual" | "phone" | "whatsapp" | "storefront" | null;
  status: PrepBoardStatus;
  subscriptionId: string | null;
  title: string;
};

export type PrepBoardData =
  | {
      date: string;
      rows: PrepBoardRow[];
      slots: PrepBoardSlotOption[];
      status: "authenticated";
      timezone: string;
    }
  | {
      date: string;
      rows: [];
      slots: [];
      status: "disabled" | "missing_tenant" | "unauthenticated";
      timezone: string;
    };

type OptionSnapshot = {
  choiceLabel?: unknown;
  groupName?: unknown;
  optionName?: unknown;
};

type PrepSnapshot = {
  prepTimeMinutes?: unknown;
};

const fallbackTimezone = "Asia/Kolkata";

function localDate(timeZone: string, value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(value);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function normalizeDate(value: string | undefined, timeZone: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localDate(timeZone);
}

function utcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function addDays(value: string, days: number) {
  const date = utcDate(value);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function timeZoneOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    second: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const localTimestamp = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );

  return localTimestamp - date.getTime();
}

function zonedDateTimeToUtc(date: string, time: string, timeZone: string) {
  const guess = new Date(`${date}T${time}.000Z`);

  return new Date(guess.getTime() - timeZoneOffsetMs(guess, timeZone));
}

function localDateRangeUtc(date: string, timeZone: string) {
  return {
    end: zonedDateTimeToUtc(addDays(date, 1), "00:00:00", timeZone),
    start: zonedDateTimeToUtc(date, "00:00:00", timeZone),
  };
}

function localTime(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone,
  }).formatToParts(value);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.hour}:${values.minute}`;
}

function dayOfWeek(value: string) {
  return utcDate(value).getUTCDay();
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function isServiceDueOnDate(
  service: { daysOfWeek: number[] | null; frequency: "daily" | "weekly" | "monthly" | "custom_days" },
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

function selectedOptionsText(options: OptionSnapshot[] | null | undefined) {
  if (!options || options.length === 0) {
    return null;
  }

  const text = options
    .map((option) => {
      const group = typeof option.groupName === "string" ? option.groupName : null;
      const choice =
        typeof option.choiceLabel === "string"
          ? option.choiceLabel
          : typeof option.optionName === "string"
            ? option.optionName
            : null;

      return group && choice ? `${group}: ${choice}` : choice;
    })
    .filter(Boolean)
    .join(", ");

  return text || null;
}

function addressText(snapshot: { city?: string | null; label?: string; line1: string; pincode?: string | null } | null) {
  if (!snapshot) {
    return null;
  }

  return [snapshot.label, snapshot.line1, snapshot.city, snapshot.pincode].filter(Boolean).join(", ");
}

function prepTimeFromSnapshot(snapshot: PrepSnapshot | null | undefined) {
  const value = snapshot?.prepTimeMinutes;

  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function money(value: number) {
  return Math.max(0, value).toFixed(2);
}

function subtractMinutes(time: string | null, minutes: number | null) {
  if (!time || minutes === null) {
    return null;
  }

  const [hours, mins] = time.split(":").map(Number);
  const total = ((hours * 60 + mins - minutes) % 1440 + 1440) % 1440;
  const nextHours = Math.floor(total / 60);
  const nextMinutes = total % 60;

  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`;
}

function minutesFromTime(time: string | null) {
  if (!time) {
    return Number.MAX_SAFE_INTEGER;
  }

  const [hours, minutes] = time.split(":").map(Number);

  return hours * 60 + minutes;
}

function fulfillmentTime(
  requestedTime: string | null,
  slotStartTime: string | null,
  createdAt: Date,
  timeZone: string,
) {
  if (requestedTime) {
    return { source: "requested" as const, value: requestedTime };
  }

  if (slotStartTime) {
    return { source: "slot" as const, value: slotStartTime };
  }

  return { source: "created" as const, value: localTime(createdAt, timeZone) };
}

function maxPrepTime(items: PrepBoardItem[]) {
  const values = items
    .map((item) => item.prepTimeMinutes)
    .filter((value): value is number => value !== null);

  return values.length > 0 ? Math.max(...values) : null;
}

function orderSection(status: PrepBoardStatus) {
  return status === "draft" || status === "confirmed" || status === "in_prep" ? "active" : "completed";
}

function subscriptionSection(status: PrepBoardStatus) {
  return status === "scheduled" ? "active" : "completed";
}

function sortRows(left: PrepBoardRow, right: PrepBoardRow) {
  if (left.section !== right.section) {
    return left.section === "active" ? -1 : 1;
  }

  const prepDiff = minutesFromTime(left.prepStartTime) - minutesFromTime(right.prepStartTime);

  if (prepDiff !== 0) {
    return prepDiff;
  }

  const fulfillmentDiff = minutesFromTime(left.fulfillmentTime) - minutesFromTime(right.fulfillmentTime);

  if (fulfillmentDiff !== 0) {
    return fulfillmentDiff;
  }

  return left.createdAt.localeCompare(right.createdAt);
}

async function getTenantTimezone(tenantId: string) {
  const [settings] = await db
    .select({ timezone: tenantSettings.timezone })
    .from(tenantSettings)
    .where(eq(tenantSettings.tenantId, tenantId))
    .limit(1);

  return settings?.timezone ?? fallbackTimezone;
}

export async function getPrepBoardData(rawDate?: string): Promise<PrepBoardData> {
  const access = await getTenantFeatureAccess(featurePolicies.prepBoard);

  if (access.status !== "enabled") {
    return {
      date: normalizeDate(rawDate, fallbackTimezone),
      rows: [],
      slots: [],
      status: access.status,
      timezone: fallbackTimezone,
    };
  }

  const tenantId = access.tenantId;
  const [timezone, slots] = await Promise.all([
    getTenantTimezone(tenantId),
    db
      .select({
        endTime: fulfillmentSlots.endTime,
        id: fulfillmentSlots.id,
        name: fulfillmentSlots.name,
        startTime: fulfillmentSlots.startTime,
      })
      .from(fulfillmentSlots)
      .where(and(eq(fulfillmentSlots.tenantId, tenantId), eq(fulfillmentSlots.isActive, true)))
      .orderBy(asc(fulfillmentSlots.sortOrder), asc(fulfillmentSlots.startTime), asc(fulfillmentSlots.name)),
  ]);
  const date = normalizeDate(rawDate, timezone);
  const createdRange = localDateRangeUtc(date, timezone);

  const orderRows = await db
    .select({
      createdAt: orders.createdAt,
      customerId: orders.customerId,
      customerName: orders.customerName,
      customerPhone: orders.customerPhone,
      deliveryAddressSnapshot: orders.deliveryAddressSnapshot,
      fulfillmentMode: orders.fulfillmentMode,
      id: orders.id,
      internalNotes: orders.internalNotes,
      notes: orders.notes,
      orderNumber: orders.orderNumber,
      paymentStatus: orders.paymentStatus,
      requestedTime: orders.requestedTime,
      scheduledDate: orders.scheduledDate,
      slotEndTime: orders.slotEndTime,
      slotId: orders.slotId,
      slotName: orders.slotName,
      slotStartTime: orders.slotStartTime,
      source: orders.source,
      status: orders.status,
      totalAmount: orders.totalAmount,
    })
    .from(orders)
    .where(
      and(
        eq(orders.tenantId, tenantId),
        or(
          eq(orders.scheduledDate, date),
          and(
            gte(orders.createdAt, createdRange.start),
            lt(orders.createdAt, createdRange.end),
            isNull(orders.requestedTime),
            isNull(orders.slotStartTime),
            lte(orders.scheduledDate, date),
          ),
        ),
      ),
    )
    .orderBy(asc(orders.slotStartTime), asc(orders.requestedTime), asc(orders.createdAt));
  const orderIds = orderRows.map((order) => order.id);
  const orderItemRows =
    orderIds.length === 0
      ? []
      : await db
          .select({
            customerNote: orderItems.customerNote,
            id: orderItems.id,
            itemName: orderItems.itemName,
            kitchenNote: orderItems.kitchenNote,
            livePrepTimeMinutes: menuItems.prepTimeMinutes,
            menuItemSnapshot: orderItems.menuItemSnapshot,
            orderId: orderItems.orderId,
            pricingUnit: orderItems.pricingUnit,
            quantity: orderItems.quantity,
            selectedOptionsSnapshot: orderItems.selectedOptionsSnapshot,
            variantName: orderItems.variantName,
          })
          .from(orderItems)
          .leftJoin(menuItems, and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, orderItems.menuItemId)))
          .where(and(eq(orderItems.tenantId, tenantId), inArray(orderItems.orderId, orderIds)))
          .orderBy(asc(orderItems.itemName));
  const orderAllocationRows =
    orderIds.length === 0
      ? []
      : await db
          .select({
            amount: paymentAllocations.amount,
            orderId: paymentAllocations.orderId,
            paymentStatus: payments.status,
          })
          .from(paymentAllocations)
          .innerJoin(payments, and(eq(payments.tenantId, tenantId), eq(payments.id, paymentAllocations.paymentId)))
          .where(and(eq(paymentAllocations.tenantId, tenantId), inArray(paymentAllocations.orderId, orderIds)));
  const orderItemsByOrderId = new Map<string, PrepBoardItem[]>();
  const orderPaymentByOrderId = new Map<string, { allocated: number; successful: number }>();

  for (const item of orderItemRows) {
    const items = orderItemsByOrderId.get(item.orderId) ?? [];
    const prepTimeMinutes = prepTimeFromSnapshot(item.menuItemSnapshot) ?? item.livePrepTimeMinutes ?? null;

    items.push({
      customerNote: item.customerNote,
      id: item.id,
      kitchenNote: item.kitchenNote,
      name: item.variantName ? `${item.itemName} - ${item.variantName}` : item.itemName,
      optionsText: selectedOptionsText(item.selectedOptionsSnapshot),
      prepTimeMinutes,
      quantity: `${item.quantity} ${item.pricingUnit}`,
    });
    orderItemsByOrderId.set(item.orderId, items);
  }

  for (const allocation of orderAllocationRows) {
    if (!allocation.orderId) {
      continue;
    }

    const totals = orderPaymentByOrderId.get(allocation.orderId) ?? { allocated: 0, successful: 0 };
    totals.allocated += Number(allocation.amount);

    if (allocation.paymentStatus === "successful") {
      totals.successful += Number(allocation.amount);
    }

    orderPaymentByOrderId.set(allocation.orderId, totals);
  }

  const serviceRows = await db
    .select({
      createdAt: subscriptionServices.createdAt,
      customerName: customers.name,
      customerPhone: customers.phone,
      deliveryAddressSnapshot: subscriptionServices.deliveryAddressSnapshot,
      daysOfWeek: subscriptionServices.daysOfWeek,
      frequency: subscriptionServices.frequency,
      fulfillmentMode: subscriptionServices.fulfillmentMode,
      id: subscriptionServices.id,
      planId: subscriptionServices.planId,
      requestedTime: subscriptionServices.requestedTime,
      selectedOptionsSnapshot: subscriptionServices.selectedOptionsSnapshot,
      serviceDescription: subscriptionServices.serviceDescription,
      serviceName: subscriptionServices.serviceName,
      slotEndTime: subscriptionServices.slotEndTime,
      slotId: subscriptionServices.slotId,
      slotName: subscriptionServices.slotName,
      slotStartTime: subscriptionServices.slotStartTime,
      sourceType: subscriptionServices.sourceType,
      startDate: subscriptions.startDate,
      subscriptionId: subscriptionServices.subscriptionId,
    })
    .from(subscriptionServices)
    .innerJoin(
      subscriptions,
      and(
        eq(subscriptions.tenantId, tenantId),
        eq(subscriptions.id, subscriptionServices.subscriptionId),
        eq(subscriptions.status, "active"),
        lte(subscriptions.startDate, date),
        gte(subscriptions.endDate, date),
      ),
    )
    .innerJoin(customers, and(eq(customers.tenantId, tenantId), eq(customers.id, subscriptions.customerId)))
    .where(eq(subscriptionServices.tenantId, tenantId))
    .orderBy(asc(subscriptionServices.slotStartTime), asc(subscriptionServices.requestedTime), asc(subscriptionServices.sortOrder));
  const subscriptionIds = Array.from(new Set(serviceRows.map((service) => service.subscriptionId)));
  const pauseRows =
    subscriptionIds.length === 0
      ? []
      : await db
          .select({ subscriptionId: subscriptionPauses.subscriptionId })
          .from(subscriptionPauses)
          .where(
            and(
              eq(subscriptionPauses.tenantId, tenantId),
              inArray(subscriptionPauses.subscriptionId, subscriptionIds),
              lte(subscriptionPauses.startDate, date),
              gte(subscriptionPauses.endDate, date),
            ),
          );
  const pausedSubscriptionIds = new Set(pauseRows.map((pause) => pause.subscriptionId));
  const dueServices = serviceRows.filter(
    (service) =>
      !pausedSubscriptionIds.has(service.subscriptionId) &&
      isServiceDueOnDate(service, service.startDate, date),
  );
  const dueServiceIds = dueServices.map((service) => service.id);
  const dueSubscriptionIds = Array.from(new Set(dueServices.map((service) => service.subscriptionId)));
  const [serviceItemRows, serviceLogRows, dayMenuRows, chargeRows] =
    dueServiceIds.length === 0
      ? [[], [], [], []]
      : await Promise.all([
          db
            .select({
              customerNote: subscriptionServiceItems.customerNote,
              id: subscriptionServiceItems.id,
              itemName: subscriptionServiceItems.itemName,
              kitchenNote: subscriptionServiceItems.kitchenNote,
              livePrepTimeMinutes: menuItems.prepTimeMinutes,
              menuItemSnapshot: subscriptionServiceItems.menuItemSnapshot,
              pricingUnit: subscriptionServiceItems.pricingUnit,
              quantity: subscriptionServiceItems.quantity,
              selectedOptionsSnapshot: subscriptionServiceItems.selectedOptionsSnapshot,
              subscriptionServiceId: subscriptionServiceItems.subscriptionServiceId,
              variantName: subscriptionServiceItems.variantName,
            })
            .from(subscriptionServiceItems)
            .leftJoin(menuItems, and(eq(menuItems.tenantId, tenantId), eq(menuItems.id, subscriptionServiceItems.menuItemId)))
            .where(and(eq(subscriptionServiceItems.tenantId, tenantId), inArray(subscriptionServiceItems.subscriptionServiceId, dueServiceIds)))
            .orderBy(asc(subscriptionServiceItems.sortOrder), asc(subscriptionServiceItems.itemName)),
          db
            .select({
              status: subscriptionServiceLogs.status,
              subscriptionServiceId: subscriptionServiceLogs.subscriptionServiceId,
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
              menuText: subscriptionPlanDayMenus.menuText,
              planId: subscriptionPlanDayMenus.planId,
              title: subscriptionPlanDayMenus.title,
            })
            .from(subscriptionPlanDayMenus)
            .where(
              and(
                eq(subscriptionPlanDayMenus.tenantId, tenantId),
                eq(subscriptionPlanDayMenus.dayOfWeek, dayOfWeek(date)),
                eq(subscriptionPlanDayMenus.isPublished, true),
              ),
            )
            .orderBy(asc(subscriptionPlanDayMenus.sortOrder)),
          db
            .select({
              amount: subscriptionCharges.amount,
              id: subscriptionCharges.id,
              status: subscriptionCharges.status,
              subscriptionId: subscriptionCharges.subscriptionId,
            })
            .from(subscriptionCharges)
            .where(
              and(
                eq(subscriptionCharges.tenantId, tenantId),
                inArray(subscriptionCharges.subscriptionId, dueSubscriptionIds),
                lte(subscriptionCharges.periodStartDate, date),
                gte(subscriptionCharges.periodEndDate, date),
              ),
            ),
        ]);
  const serviceItemsByServiceId = new Map<string, PrepBoardItem[]>();
  const serviceStatusByServiceId = new Map(serviceLogRows.map((log) => [log.subscriptionServiceId, log.status]));
  const dayMenuByPlanId = new Map(dayMenuRows.map((menu) => [menu.planId, menu]));
  const chargesBySubscriptionId = new Map<string, typeof chargeRows>();

  for (const item of serviceItemRows) {
    const items = serviceItemsByServiceId.get(item.subscriptionServiceId) ?? [];
    const prepTimeMinutes = prepTimeFromSnapshot(item.menuItemSnapshot) ?? item.livePrepTimeMinutes ?? null;

    items.push({
      customerNote: item.customerNote,
      id: item.id,
      kitchenNote: item.kitchenNote,
      name: item.variantName ? `${item.itemName} - ${item.variantName}` : item.itemName,
      optionsText: selectedOptionsText(item.selectedOptionsSnapshot as OptionSnapshot[]),
      prepTimeMinutes,
      quantity: `${item.quantity} ${item.pricingUnit}`,
    });
    serviceItemsByServiceId.set(item.subscriptionServiceId, items);
  }

  for (const charge of chargeRows) {
    const charges = chargesBySubscriptionId.get(charge.subscriptionId) ?? [];
    charges.push(charge);
    chargesBySubscriptionId.set(charge.subscriptionId, charges);
  }

  const chargeIds = chargeRows.map((charge) => charge.id);
  const chargeAllocationRows =
    chargeIds.length === 0
      ? []
      : await db
          .select({
            amount: paymentAllocations.amount,
            paymentStatus: payments.status,
            subscriptionChargeId: paymentAllocations.subscriptionChargeId,
          })
          .from(paymentAllocations)
          .innerJoin(payments, and(eq(payments.tenantId, tenantId), eq(payments.id, paymentAllocations.paymentId)))
          .where(and(eq(paymentAllocations.tenantId, tenantId), inArray(paymentAllocations.subscriptionChargeId, chargeIds)));
  const chargePaymentByChargeId = new Map<string, { allocated: number; successful: number }>();

  for (const allocation of chargeAllocationRows) {
    if (!allocation.subscriptionChargeId) {
      continue;
    }

    const totals = chargePaymentByChargeId.get(allocation.subscriptionChargeId) ?? { allocated: 0, successful: 0 };
    totals.allocated += Number(allocation.amount);

    if (allocation.paymentStatus === "successful") {
      totals.successful += Number(allocation.amount);
    }

    chargePaymentByChargeId.set(allocation.subscriptionChargeId, totals);
  }

  const rows: PrepBoardRow[] = [
    ...orderRows.map((order): PrepBoardRow => {
      const items = orderItemsByOrderId.get(order.id) ?? [];
      const prepTimeMinutes = maxPrepTime(items);
      const time = fulfillmentTime(order.requestedTime, order.slotStartTime, order.createdAt, timezone);
      const totals = orderPaymentByOrderId.get(order.id) ?? { allocated: 0, successful: 0 };
      const totalAmount = Number(order.totalAmount);
      const hasItemNotes = items.some((item) => Boolean(item.customerNote || item.kitchenNote));

      return {
        addressText: addressText(order.deliveryAddressSnapshot),
        createdAt: order.createdAt.toISOString(),
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        description: order.internalNotes ?? order.notes,
        entityId: order.id,
        fulfillmentMode: order.fulfillmentMode,
        fulfillmentTime: time.value,
        fulfillmentTimeSource: time.source,
        hasNotes: Boolean(order.internalNotes || order.notes || hasItemNotes),
        href: `/orders/${order.id}`,
        id: `order-${order.id}`,
        items,
        kind: "order",
        payment: {
          allocatedAmount: money(totals.allocated),
          quickPayDisabledReason: order.status === "cancelled" ? "Cancelled orders cannot be paid from prep board." : null,
          remainingAmount: money(totalAmount - totals.allocated),
          status: order.paymentStatus,
          successfulAmount: money(totals.successful),
          targetId: order.id,
          targetKind: "order",
          totalAmount: money(totalAmount),
        },
        prepStartTime: subtractMinutes(time.value, prepTimeMinutes),
        prepTimeMinutes,
        section: orderSection(order.status),
        serviceId: null,
        slotEndTime: order.slotEndTime,
        slotId: order.slotId,
        slotName: order.slotName,
        slotStartTime: order.slotStartTime,
        source: order.source,
        status: order.status,
        subscriptionId: null,
        title: order.orderNumber,
      };
    }),
    ...dueServices.map((service): PrepBoardRow => {
      const dayMenu = service.planId ? dayMenuByPlanId.get(service.planId) : null;
      const optionText = selectedOptionsText(service.selectedOptionsSnapshot);
      const status = serviceStatusByServiceId.get(service.id) ?? "scheduled";
      const items = serviceItemsByServiceId.get(service.id) ?? [];
      const prepTimeMinutes = maxPrepTime(items);
      const time = fulfillmentTime(service.requestedTime, service.slotStartTime, service.createdAt, timezone);
      const currentCharges = chargesBySubscriptionId.get(service.subscriptionId) ?? [];
      const payableCharges = currentCharges.filter((charge) => charge.status === "unpaid" || charge.status === "partial");
      const charge = currentCharges.length === 1 ? currentCharges[0] : payableCharges.length === 1 ? payableCharges[0] : null;
      const chargeTotals = charge ? chargePaymentByChargeId.get(charge.id) ?? { allocated: 0, successful: 0 } : null;
      const chargeAmount = charge ? Number(charge.amount) : 0;
      const hasItemNotes = items.some((item) => Boolean(item.customerNote || item.kitchenNote));
      const quickPayDisabledReason =
        !charge
          ? currentCharges.length === 0
            ? "No current charge covers this service date."
            : "Multiple current charges match this service date."
          : charge.status === "cancelled"
            ? "Cancelled charges cannot be paid from prep board."
            : null;

      return {
        addressText: addressText(service.deliveryAddressSnapshot),
        createdAt: service.createdAt.toISOString(),
        customerName: service.customerName,
        customerPhone: service.customerPhone,
        description: dayMenu?.menuText ?? optionText ?? service.serviceDescription,
        entityId: service.id,
        fulfillmentMode: service.fulfillmentMode,
        fulfillmentTime: time.value,
        fulfillmentTimeSource: time.source,
        hasNotes: Boolean(service.serviceDescription || optionText || hasItemNotes),
        href: `/subscriptions/${service.subscriptionId}`,
        id: `subscription-${service.id}`,
        items,
        kind: "subscription",
        payment: charge
          ? {
              allocatedAmount: money(chargeTotals?.allocated ?? 0),
              quickPayDisabledReason,
              remainingAmount: money(chargeAmount - (chargeTotals?.allocated ?? 0)),
              status: charge.status,
              successfulAmount: money(chargeTotals?.successful ?? 0),
              targetId: charge.id,
              targetKind: "subscriptionCharge",
              totalAmount: money(chargeAmount),
            }
          : {
              allocatedAmount: "0.00",
              quickPayDisabledReason,
              remainingAmount: "0.00",
              status: "unpaid",
              successfulAmount: "0.00",
              targetId: null,
              targetKind: null,
              totalAmount: "0.00",
            },
        prepStartTime: subtractMinutes(time.value, prepTimeMinutes),
        prepTimeMinutes,
        section: subscriptionSection(status),
        serviceId: service.id,
        slotEndTime: service.slotEndTime,
        slotId: service.slotId,
        slotName: service.slotName,
        slotStartTime: service.slotStartTime,
        source: null,
        status,
        subscriptionId: service.subscriptionId,
        title: dayMenu?.title ?? service.serviceName,
      };
    }),
  ].sort(sortRows);

  return { date, rows, slots, status: "authenticated", timezone };
}
