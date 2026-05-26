import { relations } from "drizzle-orm";
import { customers } from "./customers";
import { orderItems } from "./order-items";
import { orders } from "./orders";
import { payments } from "./payments";
import { products } from "./products";
import { recurringOrders } from "./recurring-orders";
import { tenants } from "./tenants";
import { users } from "./users";

export * from "./tenants";
export * from "./users";
export * from "./customers";
export * from "./products";
export * from "./orders";
export * from "./order-items";
export * from "./payments";
export * from "./recurring-orders";

export const tenantRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  customers: many(customers),
  products: many(products),
  orders: many(orders),
  recurringOrders: many(recurringOrders),
}));

export const userRelations = relations(users, ({ one }) => ({
  tenant: one(tenants, {
    fields: [users.tenantId],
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

export const productRelations = relations(products, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [products.tenantId],
    references: [tenants.id],
  }),
  orderItems: many(orderItems),
  recurringOrders: many(recurringOrders),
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
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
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
  product: one(products, {
    fields: [recurringOrders.productId],
    references: [products.id],
  }),
}));
