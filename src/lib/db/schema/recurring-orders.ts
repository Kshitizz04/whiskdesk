import { boolean, date, integer, pgEnum, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { menuItems } from "./menu-items";
import { tenants } from "./tenants";

export const frequencyEnum = pgEnum("frequency", ["daily", "weekly", "custom"]);

export const recurringOrders = pgTable("recurring_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  customerId: uuid("customer_id").notNull().references(() => customers.id),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id),
  frequency: frequencyEnum("frequency").notNull(),
  qty: integer("qty").notNull().default(1),
  startDate: date("start_date").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export type RecurringOrder = typeof recurringOrders.$inferSelect;
export type NewRecurringOrder = typeof recurringOrders.$inferInsert;
