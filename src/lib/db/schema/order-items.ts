import { index, jsonb, numeric, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { menuCategories } from "./menu-categories";
import { menuItemVariants } from "./menu-item-variants";
import { menuItems } from "./menu-items";
import { orders } from "./orders";
import { tenants } from "./tenants";

export type OrderItemOptionSnapshot = {
  groupName: string;
  optionName: string;
  priceDelta?: string;
};

export type OrderItemMenuSnapshot = {
  menuItemId?: string | null;
  variantId?: string | null;
  itemName: string;
  variantName?: string | null;
  categoryName?: string | null;
  prepTimeMinutes?: number | null;
  customFields?: Record<string, string | number | boolean | null>;
};

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").references(() => menuItems.id, { onDelete: "set null" }),
    variantId: uuid("variant_id").references(() => menuItemVariants.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => menuCategories.id, { onDelete: "set null" }),
    itemName: text("item_name").notNull(),
    variantName: text("variant_name"),
    categoryName: text("category_name"),
    pricingUnit: text("pricing_unit").notNull(),
    quantity: numeric("quantity", { precision: 10, scale: 3 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    taxRateSnapshot: numeric("tax_rate_snapshot", { precision: 5, scale: 2 }),
    taxAmount: numeric("tax_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    lineTotal: numeric("line_total", { precision: 10, scale: 2 }).notNull(),
    selectedOptionsSnapshot: jsonb("selected_options_snapshot").$type<OrderItemOptionSnapshot[]>(),
    menuItemSnapshot: jsonb("menu_item_snapshot").$type<OrderItemMenuSnapshot>(),
    customerNote: text("customer_note"),
    kitchenNote: text("kitchen_note"),
  },
  (table) => [
    index("order_items_tenant_order_idx").on(table.tenantId, table.orderId),
    index("order_items_tenant_menu_item_idx").on(table.tenantId, table.menuItemId),
  ],
).enableRLS();

export type OrderItem = typeof orderItems.$inferSelect;
export type NewOrderItem = typeof orderItems.$inferInsert;
