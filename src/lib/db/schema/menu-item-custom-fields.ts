import {
  boolean,
  foreignKey,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { menuItems } from "./menu-items";
import { tenants } from "./tenants";

export const menuItemCustomFieldTypeEnum = pgEnum("menu_item_custom_field_type", [
  "text",
  "number",
  "boolean",
]);

export const menuItemCustomFields = pgTable(
  "menu_item_custom_fields",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    label: text("label").notNull(),
    fieldType: menuItemCustomFieldTypeEnum("field_type").notNull(),
    isRequired: boolean("is_required").notNull().default(false),
    showOnStorefront: boolean("show_on_storefront").notNull().default(true),
    showOnWhatsapp: boolean("show_on_whatsapp").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("menu_item_custom_fields_tenant_key_idx").on(table.tenantId, table.key)],
).enableRLS();

export const menuItemCustomFieldValues = pgTable(
  "menu_item_custom_field_values",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
    fieldId: uuid("field_id").notNull(),
    textValue: text("text_value"),
    numberValue: numeric("number_value", { precision: 12, scale: 2 }),
    booleanValue: boolean("boolean_value"),
  },
  (table) => [
    foreignKey({
      name: "micfv_field_id_fk",
      columns: [table.fieldId],
      foreignColumns: [menuItemCustomFields.id],
    }).onDelete("cascade"),
    uniqueIndex("menu_item_custom_field_values_item_field_idx").on(table.menuItemId, table.fieldId),
  ],
).enableRLS();

export type MenuItemCustomField = typeof menuItemCustomFields.$inferSelect;
export type NewMenuItemCustomField = typeof menuItemCustomFields.$inferInsert;
export type MenuItemCustomFieldValue = typeof menuItemCustomFieldValues.$inferSelect;
export type NewMenuItemCustomFieldValue = typeof menuItemCustomFieldValues.$inferInsert;
