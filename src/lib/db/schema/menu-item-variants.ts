import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { menuItems } from "./menu-items";
import { tenants } from "./tenants";

export const menuItemVariants = pgTable(
  "menu_item_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("Regular"),
    price: numeric("price", { precision: 10, scale: 2 }).notNull(),
    pricingUnit: text("pricing_unit").notNull().default("piece"),
    sortOrder: integer("sort_order").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("menu_item_variants_tenant_item_idx").on(table.tenantId, table.menuItemId),
    uniqueIndex("menu_item_variants_item_name_idx").on(table.menuItemId, table.name),
    uniqueIndex("menu_item_variants_one_default_idx")
      .on(table.menuItemId)
      .where(sql`${table.isDefault} = true`),
  ],
).enableRLS();

export type MenuItemVariant = typeof menuItemVariants.$inferSelect;
export type NewMenuItemVariant = typeof menuItemVariants.$inferInsert;
