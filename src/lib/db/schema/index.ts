import { relations } from "drizzle-orm";
import { customerAddresses } from "./customer-addresses";
import { customers } from "./customers";
import { documentNumberCounters } from "./document-number-counters";
import { fulfillmentSlots, tenantSettings } from "./fulfillment";
import { menuCategories } from "./menu-categories";
import { menuItemCustomFields, menuItemCustomFieldValues } from "./menu-item-custom-fields";
import { menuItemVariants } from "./menu-item-variants";
import { menuItems } from "./menu-items";
import { mediaAssets } from "./media-assets";
import { orderItems } from "./order-items";
import { orders } from "./orders";
import { paymentAllocations, payments } from "./payments";
import {
  subscriptionCharges,
  subscriptionPauses,
  subscriptionPlanDayMenus,
  subscriptionPlanVariants,
  subscriptionPlans,
  subscriptionServiceItems,
  subscriptionServices,
  subscriptions,
  subscriptionServiceLogs,
} from "./subscriptions";
import { tenants } from "./tenants";

export * from "./tenants";
export * from "./fulfillment";
export * from "./customers";
export * from "./customer-addresses";
export * from "./document-number-counters";
export * from "./menu-categories";
export * from "./menu-items";
export * from "./menu-item-variants";
export * from "./menu-item-custom-fields";
export * from "./media-assets";
export * from "./orders";
export * from "./order-items";
export * from "./payments";
export * from "./subscriptions";

export const tenantRelations = relations(tenants, ({ one, many }) => ({
  settings: one(tenantSettings, {
    fields: [tenants.id],
    references: [tenantSettings.tenantId],
  }),
  fulfillmentSlots: many(fulfillmentSlots),
  customers: many(customers),
  customerAddresses: many(customerAddresses),
  documentNumberCounters: many(documentNumberCounters),
  menuCategories: many(menuCategories),
  menuItems: many(menuItems),
  menuItemVariants: many(menuItemVariants),
  menuItemCustomFields: many(menuItemCustomFields),
  menuItemCustomFieldValues: many(menuItemCustomFieldValues),
  mediaAssets: many(mediaAssets),
  orders: many(orders),
  orderItems: many(orderItems),
  payments: many(payments),
  paymentAllocations: many(paymentAllocations),
  subscriptions: many(subscriptions),
  subscriptionPlans: many(subscriptionPlans),
  subscriptionPlanVariants: many(subscriptionPlanVariants),
  subscriptionPlanDayMenus: many(subscriptionPlanDayMenus),
  subscriptionServices: many(subscriptionServices),
  subscriptionServiceItems: many(subscriptionServiceItems),
  subscriptionPauses: many(subscriptionPauses),
  subscriptionServiceLogs: many(subscriptionServiceLogs),
  subscriptionCharges: many(subscriptionCharges),
}));

export const tenantSettingsRelations = relations(tenantSettings, ({ one }) => ({
  tenant: one(tenants, {
    fields: [tenantSettings.tenantId],
    references: [tenants.id],
  }),
}));

export const fulfillmentSlotRelations = relations(fulfillmentSlots, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [fulfillmentSlots.tenantId],
    references: [tenants.id],
  }),
  orders: many(orders),
  subscriptionServices: many(subscriptionServices),
  subscriptionServiceLogs: many(subscriptionServiceLogs),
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
  addresses: many(customerAddresses),
  orders: many(orders),
  payments: many(payments),
  subscriptions: many(subscriptions),
  subscriptionCharges: many(subscriptionCharges),
}));

export const customerAddressRelations = relations(customerAddresses, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [customerAddresses.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [customerAddresses.customerId],
    references: [customers.id],
  }),
  orders: many(orders),
  subscriptionServices: many(subscriptionServices),
}));

export const documentNumberCounterRelations = relations(documentNumberCounters, ({ one }) => ({
  tenant: one(tenants, {
    fields: [documentNumberCounters.tenantId],
    references: [tenants.id],
  }),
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
  variants: many(menuItemVariants),
  customFieldValues: many(menuItemCustomFieldValues),
  orderItems: many(orderItems),
  subscriptionServiceItems: many(subscriptionServiceItems),
}));

export const menuItemVariantRelations = relations(menuItemVariants, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [menuItemVariants.tenantId],
    references: [tenants.id],
  }),
  menuItem: one(menuItems, {
    fields: [menuItemVariants.menuItemId],
    references: [menuItems.id],
  }),
  orderItems: many(orderItems),
  subscriptionServiceItems: many(subscriptionServiceItems),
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
  slot: one(fulfillmentSlots, {
    fields: [orders.slotId],
    references: [fulfillmentSlots.id],
  }),
  address: one(customerAddresses, {
    fields: [orders.addressId],
    references: [customerAddresses.id],
  }),
  items: many(orderItems),
  paymentAllocations: many(paymentAllocations),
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
  variant: one(menuItemVariants, {
    fields: [orderItems.variantId],
    references: [menuItemVariants.id],
  }),
  category: one(menuCategories, {
    fields: [orderItems.categoryId],
    references: [menuCategories.id],
  }),
}));

export const paymentRelations = relations(payments, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [payments.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [payments.customerId],
    references: [customers.id],
  }),
  allocations: many(paymentAllocations),
}));

export const paymentAllocationRelations = relations(paymentAllocations, ({ one }) => ({
  tenant: one(tenants, {
    fields: [paymentAllocations.tenantId],
    references: [tenants.id],
  }),
  payment: one(payments, {
    fields: [paymentAllocations.paymentId],
    references: [payments.id],
  }),
  order: one(orders, {
    fields: [paymentAllocations.orderId],
    references: [orders.id],
  }),
  subscriptionCharge: one(subscriptionCharges, {
    fields: [paymentAllocations.subscriptionChargeId],
    references: [subscriptionCharges.id],
  }),
}));

export const subscriptionPlanRelations = relations(subscriptionPlans, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [subscriptionPlans.tenantId],
    references: [tenants.id],
  }),
  variants: many(subscriptionPlanVariants),
  dayMenus: many(subscriptionPlanDayMenus),
  services: many(subscriptionServices),
}));

export const subscriptionPlanVariantRelations = relations(subscriptionPlanVariants, ({ one }) => ({
  tenant: one(tenants, {
    fields: [subscriptionPlanVariants.tenantId],
    references: [tenants.id],
  }),
  plan: one(subscriptionPlans, {
    fields: [subscriptionPlanVariants.planId],
    references: [subscriptionPlans.id],
  }),
}));

export const subscriptionPlanDayMenuRelations = relations(subscriptionPlanDayMenus, ({ one }) => ({
  tenant: one(tenants, {
    fields: [subscriptionPlanDayMenus.tenantId],
    references: [tenants.id],
  }),
  plan: one(subscriptionPlans, {
    fields: [subscriptionPlanDayMenus.planId],
    references: [subscriptionPlans.id],
  }),
}));

export const subscriptionRelations = relations(subscriptions, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [subscriptions.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [subscriptions.customerId],
    references: [customers.id],
  }),
  services: many(subscriptionServices),
  pauses: many(subscriptionPauses),
  serviceLogs: many(subscriptionServiceLogs),
  charges: many(subscriptionCharges),
}));

export const subscriptionServiceRelations = relations(subscriptionServices, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [subscriptionServices.tenantId],
    references: [tenants.id],
  }),
  subscription: one(subscriptions, {
    fields: [subscriptionServices.subscriptionId],
    references: [subscriptions.id],
  }),
  plan: one(subscriptionPlans, {
    fields: [subscriptionServices.planId],
    references: [subscriptionPlans.id],
  }),
  planVariant: one(subscriptionPlanVariants, {
    fields: [subscriptionServices.planVariantId],
    references: [subscriptionPlanVariants.id],
  }),
  slot: one(fulfillmentSlots, {
    fields: [subscriptionServices.slotId],
    references: [fulfillmentSlots.id],
  }),
  address: one(customerAddresses, {
    fields: [subscriptionServices.addressId],
    references: [customerAddresses.id],
  }),
  items: many(subscriptionServiceItems),
  serviceLogs: many(subscriptionServiceLogs),
}));

export const subscriptionServiceItemRelations = relations(subscriptionServiceItems, ({ one }) => ({
  tenant: one(tenants, {
    fields: [subscriptionServiceItems.tenantId],
    references: [tenants.id],
  }),
  service: one(subscriptionServices, {
    fields: [subscriptionServiceItems.subscriptionServiceId],
    references: [subscriptionServices.id],
  }),
  menuItem: one(menuItems, {
    fields: [subscriptionServiceItems.menuItemId],
    references: [menuItems.id],
  }),
  variant: one(menuItemVariants, {
    fields: [subscriptionServiceItems.variantId],
    references: [menuItemVariants.id],
  }),
}));

export const subscriptionPauseRelations = relations(subscriptionPauses, ({ one }) => ({
  tenant: one(tenants, {
    fields: [subscriptionPauses.tenantId],
    references: [tenants.id],
  }),
  subscription: one(subscriptions, {
    fields: [subscriptionPauses.subscriptionId],
    references: [subscriptions.id],
  }),
}));

export const subscriptionServiceLogRelations = relations(subscriptionServiceLogs, ({ one }) => ({
  tenant: one(tenants, {
    fields: [subscriptionServiceLogs.tenantId],
    references: [tenants.id],
  }),
  subscription: one(subscriptions, {
    fields: [subscriptionServiceLogs.subscriptionId],
    references: [subscriptions.id],
  }),
  service: one(subscriptionServices, {
    fields: [subscriptionServiceLogs.subscriptionServiceId],
    references: [subscriptionServices.id],
  }),
  slot: one(fulfillmentSlots, {
    fields: [subscriptionServiceLogs.slotId],
    references: [fulfillmentSlots.id],
  }),
}));

export const subscriptionChargeRelations = relations(subscriptionCharges, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [subscriptionCharges.tenantId],
    references: [tenants.id],
  }),
  customer: one(customers, {
    fields: [subscriptionCharges.customerId],
    references: [customers.id],
  }),
  subscription: one(subscriptions, {
    fields: [subscriptionCharges.subscriptionId],
    references: [subscriptions.id],
  }),
  paymentAllocations: many(paymentAllocations),
}));
