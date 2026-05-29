import { relations } from "drizzle-orm";
import { customers } from "./customers";
import { menuCategories } from "./menu-categories";
import { menuItemCustomFields, menuItemCustomFieldValues } from "./menu-item-custom-fields";
import { menuItems } from "./menu-items";
import { mediaAssets } from "./media-assets";
import { orderItems } from "./order-items";
import { orders } from "./orders";
import { payments } from "./payments";
import { recurringOrders } from "./recurring-orders";
import { tenants } from "./tenants";

export * from "./tenants";
export * from "./customers";
export * from "./menu-categories";
export * from "./menu-items";
export * from "./menu-item-custom-fields";
export * from "./media-assets";
export * from "./orders";
export * from "./order-items";
export * from "./payments";
export * from "./recurring-orders";

export const tenantRelations = relations(tenants, ({ many }) => ({
  customers: many(customers),
  menuCategories: many(menuCategories),
  menuItems: many(menuItems),
  menuItemCustomFields: many(menuItemCustomFields),
  menuItemCustomFieldValues: many(menuItemCustomFieldValues),
  mediaAssets: many(mediaAssets),
  orders: many(orders),
  orderItems: many(orderItems),
  recurringOrders: many(recurringOrders),
}));

export const mediaAssetRelations = relations(mediaAssets, ({ one }) => ({
  tenant: one(tenants, {
    fields: [mediaAssets.tenantId],
    references: [tenants.id],
  }),
}));

export const customerRelations = relations(customers, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [customers.tenantId],
    references: [tenants.id],
  }),
  orders: many(orders),
  recurringOrders: many(recurringOrders),
}));

export const menuCategoryRelations = relations(menuCategories, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuCategories.tenantId],
    references: [tenants.id],
  }),
  menuItems: many(menuItems),
  orderItems: many(orderItems),
}));

export const menuItemRelations = relations(menuItems, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuItems.tenantId],
    references: [tenants.id],
  }),
  category: one(menuCategories, {
    fields: [menuItems.categoryId],
    references: [menuCategories.id],
  }),
  customFieldValues: many(menuItemCustomFieldValues),
  orderItems: many(orderItems),
  recurringOrders: many(recurringOrders),
}));

export const menuItemCustomFieldRelations = relations(menuItemCustomFields, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuItemCustomFields.tenantId],
    references: [tenants.id],
  }),
  values: many(menuItemCustomFieldValues),
}));

export const menuItemCustomFieldValueRelations = relations(menuItemCustomFieldValues, ({ one }) => ({
  tenant: one(tenants, {
    fields: [menuItemCustomFieldValues.tenantId],
    references: [tenants.id],
  }),
  menuItem: one(menuItems, {
    fields: [menuItemCustomFieldValues.menuItemId],
    references: [menuItems.id],
  }),
  field: one(menuItemCustomFields, {
    fields: [menuItemCustomFieldValues.fieldId],
    references: [menuItemCustomFields.id],
  }),
}));

export const orderRelations = relations(orders, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [orders.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [orders.customerId],
    references: [customers.id],
  }),
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemRelations = relations(orderItems, ({ one }) => ({
  tenant: one(tenants, {
    fields: [orderItems.tenantId],
    references: [tenants.id],
  }),
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
  category: one(menuCategories, {
    fields: [orderItems.categoryId],
    references: [menuCategories.id],
  }),
}));

export const paymentRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));

export const recurringOrderRelations = relations(recurringOrders, ({ one }) => ({
  tenant: one(tenants, {
    fields: [recurringOrders.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [recurringOrders.customerId],
    references: [customers.id],
  }),
  menuItem: one(menuItems, {
    fields: [recurringOrders.menuItemId],
    references: [menuItems.id],
  }),
}));
