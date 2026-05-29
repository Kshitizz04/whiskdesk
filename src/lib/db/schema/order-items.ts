import { integer, numeric, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { menuCategories } from "./menu-categories";
import { menuItems } from "./menu-items";
import { orders } from "./orders";
import { tenants } from "./tenants";

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id),
  itemName: text("item_name").notNull(),
  categoryId: uuid("category_id").references(() => menuCategories.id, { onDelete: "set null" }),
  categoryName: text("category_name").notNull(),
  pricingUnit: text("pricing_unit").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 10, scale: 2 }).notNull(),
}).enableRLS();

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
