import {
  boolean,
  check,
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
import { sql } from "drizzle-orm";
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
  "monthly",
  "custom_days",
]);
export const subscriptionBillingCycleEnum = pgEnum("subscription_billing_cycle", [
  "weekly",
  "monthly",
]);
export const subscriptionPriceModeEnum = pgEnum("subscription_price_mode", [
  "fixed_cycle_price",
  "per_served_service",
]);
export const subscriptionServiceSourceEnum = pgEnum("subscription_service_source", [
  "plan",
  "product",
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
export const subscriptionChargeTypeEnum = pgEnum("subscription_charge_type", [
  "billing",
  "adjustment",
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

export type SubscriptionMenuItemSnapshot = {
  menuItemId?: string | null;
  variantId?: string | null;
  itemName: string;
  variantName?: string | null;
  categoryName?: string | null;
  prepTimeMinutes?: number | null;
  customFields?: Record<string, string | number | boolean | null>;
};

export type SubscriptionPlanSnapshot = {
  id: string;
  name: string;
  description?: string | null;
  variantId?: string | null;
  variantName?: string | null;
  variantAmount?: string | null;
};

export type SubscriptionPlanOptionChoice = {
  id: string;
  label: string;
};

export type SubscriptionPlanOptionGroup = {
  id: string;
  name: string;
  required?: boolean;
  minSelections?: number;
  maxSelections?: number;
  choices: SubscriptionPlanOptionChoice[];
};

export type SubscriptionSelectedOptionSnapshot = {
  groupId: string;
  groupName: string;
  choiceId: string;
  choiceLabel: string;
};

export type SubscriptionBillingBreakdownLine = {
  kind: "cycle" | "remainder";
  periodStartDate: string;
  periodEndDate: string;
  scheduledServiceCount: number;
  calculatedBaseAmount: string;
  finalBaseAmount: string;
  discountAmount: string;
  discountedBaseAmount: string;
  taxAmount: string;
  totalAmount: string;
};

export type SubscriptionBillingBreakdownSnapshot = {
  pricingMode: "fixed_cycle_price" | "per_served_service";
  billingCycle: "weekly" | "monthly";
  lines: SubscriptionBillingBreakdownLine[];
};

export const subscriptionPlans = pgTable(
  "subscription_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    optionGroups: jsonb("option_groups").$type<SubscriptionPlanOptionGroup[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_plans_tenant_active_idx").on(table.tenantId, table.isActive),
    index("subscription_plans_tenant_sort_idx").on(table.tenantId, table.sortOrder),
    uniqueIndex("subscription_plans_tenant_name_idx").on(table.tenantId, table.name),
  ],
).enableRLS();

export const subscriptionPlanVariants = pgTable(
  "subscription_plan_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").notNull().references(() => subscriptionPlans.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull().default("0"),
    notes: text("notes"),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_plan_variants_tenant_plan_idx").on(table.tenantId, table.planId),
    uniqueIndex("subscription_plan_variants_tenant_plan_name_idx").on(table.tenantId, table.planId, table.name),
  ],
).enableRLS();

export const subscriptionPlanDayMenus = pgTable(
  "subscription_plan_day_menus",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").notNull().references(() => subscriptionPlans.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(),
    title: text("title"),
    menuText: text("menu_text").notNull(),
    isPublished: boolean("is_published").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_plan_day_menus_tenant_plan_idx").on(table.tenantId, table.planId),
    uniqueIndex("subscription_plan_day_menus_plan_day_idx").on(table.tenantId, table.planId, table.dayOfWeek),
  ],
).enableRLS();

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionNumber: text("subscription_number").notNull(),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    status: subscriptionStatusEnum("status").notNull().default("active"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    billingCycle: subscriptionBillingCycleEnum("billing_cycle").notNull().default("monthly"),
    priceMode: subscriptionPriceModeEnum("price_mode").notNull().default("fixed_cycle_price"),
    perServiceAmount: numeric("per_service_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    scheduledServiceCount: integer("scheduled_service_count").notNull().default(0),
    calculatedBaseAmount: numeric("calculated_base_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    overriddenBaseAmount: numeric("overridden_base_amount", { precision: 10, scale: 2 }),
    finalBaseAmount: numeric("final_base_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    discountedBaseAmount: numeric("discounted_base_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    taxRateSnapshot: numeric("tax_rate_snapshot", { precision: 5, scale: 2 }),
    taxAmount: numeric("tax_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    effectivePerServiceAmount: numeric("effective_per_service_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    billingBreakdown: jsonb("billing_breakdown").$type<SubscriptionBillingBreakdownSnapshot>().notNull().default({ pricingMode: "fixed_cycle_price", billingCycle: "monthly", lines: [] }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscriptions_tenant_customer_idx").on(table.tenantId, table.customerId),
    index("subscriptions_tenant_status_idx").on(table.tenantId, table.status),
    uniqueIndex("subscriptions_tenant_subscription_number_idx").on(table.tenantId, table.subscriptionNumber),
  ],
).enableRLS();

export const subscriptionServices = pgTable(
  "subscription_services",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
    sourceType: subscriptionServiceSourceEnum("source_type").notNull(),
    planId: uuid("plan_id").references(() => subscriptionPlans.id, { onDelete: "set null" }),
    planVariantId: uuid("plan_variant_id").references(() => subscriptionPlanVariants.id, { onDelete: "set null" }),
    serviceName: text("service_name").notNull(),
    serviceDescription: text("service_description"),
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
    selectedOptionsSnapshot: jsonb("selected_options_snapshot").$type<SubscriptionSelectedOptionSnapshot[]>().notNull().default([]),
    menuItemSnapshot: jsonb("menu_item_snapshot").$type<SubscriptionMenuItemSnapshot>(),
    planSnapshot: jsonb("plan_snapshot").$type<SubscriptionPlanSnapshot>(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_services_tenant_subscription_idx").on(table.tenantId, table.subscriptionId),
    index("subscription_services_tenant_plan_idx").on(table.tenantId, table.planId),
    index("subscription_services_tenant_schedule_idx").on(table.tenantId, table.frequency),
    check(
      "subscription_services_single_source_chk",
      sql`(
        (${table.sourceType} = 'plan' and ${table.planId} is not null and ${table.planVariantId} is not null)
        or (${table.sourceType} = 'product' and ${table.planId} is null and ${table.planVariantId} is null)
      )`,
    ),
  ],
).enableRLS();

export const subscriptionServiceItems = pgTable(
  "subscription_service_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    subscriptionServiceId: uuid("subscription_service_id")
      .notNull()
      .references(() => subscriptionServices.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => menuItemVariants.id, { onDelete: "set null" }),
    categoryName: text("category_name"),
    itemName: text("item_name").notNull(),
    variantName: text("variant_name"),
    pricingUnit: text("pricing_unit").notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    taxRateSnapshot: numeric("tax_rate_snapshot", { precision: 5, scale: 2 }),
    taxAmount: numeric("tax_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    lineTotal: numeric("line_total", { precision: 10, scale: 2 }).notNull(),
    selectedOptionsSnapshot: jsonb("selected_options_snapshot").$type<Record<string, unknown>[]>().notNull().default([]),
    menuItemSnapshot: jsonb("menu_item_snapshot").$type<SubscriptionMenuItemSnapshot>(),
    customerNote: text("customer_note"),
    kitchenNote: text("kitchen_note"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("subscription_service_items_tenant_service_idx").on(table.tenantId, table.subscriptionServiceId),
    index("subscription_service_items_tenant_menu_item_idx").on(table.tenantId, table.menuItemId),
  ],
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
    subscriptionServiceId: uuid("subscription_service_id")
      .notNull()
      .references(() => subscriptionServices.id, { onDelete: "cascade" }),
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
    index("subscription_service_logs_tenant_subscription_idx").on(table.tenantId, table.subscriptionId),
    uniqueIndex("subscription_service_logs_service_date_idx").on(table.subscriptionServiceId, table.serviceDate),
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
    chargeType: subscriptionChargeTypeEnum("charge_type").notNull().default("billing"),
    status: subscriptionChargeStatusEnum("status").notNull().default("unpaid"),
    notes: text("notes"),
    adjustmentReason: text("adjustment_reason"),
    adjustmentSource: text("adjustment_source"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("subscription_charges_tenant_customer_status_idx").on(table.tenantId, table.customerId, table.status),
    index("subscription_charges_tenant_subscription_idx").on(table.tenantId, table.subscriptionId),
    uniqueIndex("subscription_charges_tenant_period_idx").on(
      table.tenantId,
      table.subscriptionId,
      table.periodStartDate,
      table.periodEndDate,
    ).where(sql`${table.chargeType} = 'billing'`),
  ],
).enableRLS();

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type NewSubscriptionPlan = typeof subscriptionPlans.$inferInsert;
export type SubscriptionPlanVariant = typeof subscriptionPlanVariants.$inferSelect;
export type NewSubscriptionPlanVariant = typeof subscriptionPlanVariants.$inferInsert;
export type SubscriptionPlanDayMenu = typeof subscriptionPlanDayMenus.$inferSelect;
export type NewSubscriptionPlanDayMenu = typeof subscriptionPlanDayMenus.$inferInsert;
export type SubscriptionService = typeof subscriptionServices.$inferSelect;
export type NewSubscriptionService = typeof subscriptionServices.$inferInsert;
export type SubscriptionServiceItem = typeof subscriptionServiceItems.$inferSelect;
export type NewSubscriptionServiceItem = typeof subscriptionServiceItems.$inferInsert;
export type SubscriptionPause = typeof subscriptionPauses.$inferSelect;
export type NewSubscriptionPause = typeof subscriptionPauses.$inferInsert;
export type SubscriptionServiceLog = typeof subscriptionServiceLogs.$inferSelect;
export type NewSubscriptionServiceLog = typeof subscriptionServiceLogs.$inferInsert;
export type SubscriptionCharge = typeof subscriptionCharges.$inferSelect;
export type NewSubscriptionCharge = typeof subscriptionCharges.$inferInsert;
