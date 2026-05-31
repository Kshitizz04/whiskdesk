import {
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { customerAddresses } from "./customer-addresses";
import { customers } from "./customers";
import { fulfillmentModeEnum, fulfillmentSlots } from "./fulfillment";
import { menuItemVariants } from "./menu-item-variants";
import { menuItems } from "./menu-items";
import { tenants } from "./tenants";

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "paused",
  "ended",
  "cancelled",
]);
export const subscriptionFrequencyEnum = pgEnum("frequency", [
  "daily",
  "weekly",
  "custom",
  "custom_days",
]);
export const subscriptionBillingCycleEnum = pgEnum("subscription_billing_cycle", [
  "weekly",
  "monthly",
  "custom",
]);
export const subscriptionPriceModeEnum = pgEnum("subscription_price_mode", [
  "fixed_contract_price",
  "current_menu_price",
]);
export const subscriptionServiceStatusEnum = pgEnum("subscription_service_status", [
  "scheduled",
  "served",
  "skipped",
  "cancelled",
]);
export const subscriptionChargeStatusEnum = pgEnum("subscription_charge_status", [
  "unpaid",
  "partial",
  "paid",
  "cancelled",
]);

export type SubscriptionAddressSnapshot = {
  id?: string;
  label?: string;
  recipientName?: string | null;
  phone?: string | null;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  deliveryInstructions?: string | null;
};

export type SubscriptionItemSnapshot = {
  menuItemId?: string | null;
  variantId?: string | null;
  itemName: string;
  variantName?: string | null;
  categoryName?: string | null;
  customFields?: Record<string, string | number | boolean | null>;
};

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    frequency: subscriptionFrequencyEnum("frequency").notNull().default("daily"),
    daysOfWeek: jsonb("days_of_week").$type<number[]>(),
    fulfillmentMode: fulfillmentModeEnum("fulfillment_mode").notNull().default("delivery"),
    slotId: uuid("slot_id").references(() => fulfillmentSlots.id, { onDelete: "set null" }),
    slotName: text("slot_name"),
    slotStartTime: time("slot_start_time"),
    slotEndTime: time("slot_end_time"),
    requestedTime: time("requested_time"),
    addressId: uuid("address_id").references(() => customerAddresses.id, { onDelete: "set null" }),
    deliveryAddressSnapshot: jsonb("delivery_address_snapshot").$type<SubscriptionAddressSnapshot>(),
    billingCycle: subscriptionBillingCycleEnum("billing_cycle").notNull().default("monthly"),
    priceMode: subscriptionPriceModeEnum("price_mode").notNull().default("fixed_contract_price"),
    cycleAmount: numeric("cycle_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscriptions_tenant_customer_idx").on(table.tenantId, table.customerId),
    index("subscriptions_tenant_status_idx").on(table.tenantId, table.status),
  ],
).enableRLS();

export const subscriptionItems = pgTable(
  "subscription_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => menuItemVariants.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    variantName: text("variant_name"),
    categoryName: text("category_name"),
    pricingUnit: text("pricing_unit").notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    selectedOptionsSnapshot: jsonb("selected_options_snapshot").$type<Record<string, unknown>[]>(),
    menuItemSnapshot: jsonb("menu_item_snapshot").$type<SubscriptionItemSnapshot>(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("subscription_items_tenant_subscription_idx").on(table.tenantId, table.subscriptionId)],
).enableRLS();

export const subscriptionPauses = pgTable(
  "subscription_pauses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("subscription_pauses_tenant_subscription_idx").on(table.tenantId, table.subscriptionId)],
).enableRLS();

export const subscriptionServiceLogs = pgTable(
  "subscription_service_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    serviceDate: date("service_date").notNull(),
    status: subscriptionServiceStatusEnum("status").notNull().default("scheduled"),
    slotId: uuid("slot_id").references(() => fulfillmentSlots.id, { onDelete: "set null" }),
    slotName: text("slot_name"),
    slotStartTime: time("slot_start_time"),
    slotEndTime: time("slot_end_time"),
    requestedTime: time("requested_time"),
    servedAt: timestamp("served_at", { withTimezone: true }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_service_logs_tenant_date_status_idx").on(table.tenantId, table.serviceDate, table.status),
    uniqueIndex("subscription_service_logs_subscription_date_idx").on(table.subscriptionId, table.serviceDate),
  ],
).enableRLS();

export const subscriptionCharges = pgTable(
  "subscription_charges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    periodStartDate: date("period_start_date").notNull(),
    periodEndDate: date("period_end_date").notNull(),
    dueDate: date("due_date"),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    status: subscriptionChargeStatusEnum("status").notNull().default("unpaid"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_charges_tenant_customer_status_idx").on(table.tenantId, table.customerId, table.status),
    index("subscription_charges_tenant_subscription_idx").on(table.tenantId, table.subscriptionId),
  ],
).enableRLS();

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type SubscriptionItem = typeof subscriptionItems.$inferSelect;
export type NewSubscriptionItem = typeof subscriptionItems.$inferInsert;
export type SubscriptionPause = typeof subscriptionPauses.$inferSelect;
export type NewSubscriptionPause = typeof subscriptionPauses.$inferInsert;
export type SubscriptionServiceLog = typeof subscriptionServiceLogs.$inferSelect;
export type NewSubscriptionServiceLog = typeof subscriptionServiceLogs.$inferInsert;
export type SubscriptionCharge = typeof subscriptionCharges.$inferSelect;
export type NewSubscriptionCharge = typeof subscriptionCharges.$inferInsert;
