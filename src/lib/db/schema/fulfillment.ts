import {
  boolean,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

export const fulfillmentModeEnum = pgEnum("fulfillment_mode", ["delivery", "pickup", "dine_in"]);
export const tenantTaxModeEnum = pgEnum("tenant_tax_mode", ["none", "gst_regular", "composition"]);

export const tenantSettings = pgTable("tenant_settings", {
  tenantId: uuid("tenant_id").primaryKey().references(() => tenants.id, { onDelete: "cascade" }),
  allowDelivery: boolean("allow_delivery").notNull().default(true),
  allowPickup: boolean("allow_pickup").notNull().default(true),
  allowDineIn: boolean("allow_dine_in").notNull().default(false),
  enableRegularOrders: boolean("enable_regular_orders").notNull().default(true),
  enableRecurringProducts: boolean("enable_recurring_products").notNull().default(false),
  enableSubscriptionPlans: boolean("enable_subscription_plans").notNull().default(false),
  defaultFulfillmentMode: fulfillmentModeEnum("default_fulfillment_mode").notNull().default("delivery"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  currency: text("currency").notNull().default("INR"),
  gstin: text("gstin"),
  fssaiLicenseNumber: text("fssai_license_number"),
  taxMode: tenantTaxModeEnum("tax_mode").notNull().default("none"),
  defaultTaxRate: numeric("default_tax_rate", { precision: 5, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const fulfillmentSlots = pgTable(
  "fulfillment_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("fulfillment_slots_tenant_active_idx").on(table.tenantId, table.isActive),
    uniqueIndex("fulfillment_slots_tenant_name_idx").on(table.tenantId, table.name),
  ],
).enableRLS();

export type TenantSetting = typeof tenantSettings.$inferSelect;
export type NewTenantSetting = typeof tenantSettings.$inferInsert;
export type FulfillmentSlot = typeof fulfillmentSlots.$inferSelect;
export type NewFulfillmentSlot = typeof fulfillmentSlots.$inferInsert;
