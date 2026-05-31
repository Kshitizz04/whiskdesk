import {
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
  date,
} from "drizzle-orm/pg-core";
import { customerAddresses } from "./customer-addresses";
import { customers } from "./customers";
import { fulfillmentModeEnum, fulfillmentSlots } from "./fulfillment";
import { tenants } from "./tenants";

export const orderStatusEnum = pgEnum("order_status", [
  "draft",
  "confirmed",
  "in_prep",
  "ready",
  "out_for_delivery",
  "delivered",
  "cancelled",
]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "partial", "paid", "refunded"]);
export const orderSourceEnum = pgEnum("order_source", ["manual", "phone", "whatsapp", "storefront"]);

export type OrderCustomerSnapshot = {
  id: string;
  name: string;
  phone: string;
  phoneNormalized: string;
};

export type OrderAddressSnapshot = {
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

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull(),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    source: orderSourceEnum("source").notNull().default("manual"),
    fulfillmentMode: fulfillmentModeEnum("fulfillment_mode").notNull().default("delivery"),
    status: orderStatusEnum("status").notNull().default("confirmed"),
    scheduledDate: date("scheduled_date").notNull(),
    slotId: uuid("slot_id").references(() => fulfillmentSlots.id, { onDelete: "set null" }),
    slotName: text("slot_name"),
    slotStartTime: time("slot_start_time"),
    slotEndTime: time("slot_end_time"),
    requestedTime: time("requested_time"),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    customerPhoneNormalized: text("customer_phone_normalized").notNull(),
    customerSnapshot: jsonb("customer_snapshot").$type<OrderCustomerSnapshot>().notNull(),
    addressId: uuid("address_id").references(() => customerAddresses.id, { onDelete: "set null" }),
    deliveryAddressSnapshot: jsonb("delivery_address_snapshot").$type<OrderAddressSnapshot>(),
    dineInLabel: text("dine_in_label"),
    partySize: integer("party_size"),
    subtotalAmount: numeric("subtotal_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    packagingAmount: numeric("packaging_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    deliveryAmount: numeric("delivery_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    taxAmount: numeric("tax_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    roundingAmount: numeric("rounding_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    totalAmount: numeric("total_amount", { precision: 10, scale: 2 }).notNull().default("0"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    notes: text("notes"),
    internalNotes: text("internal_notes"),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("orders_tenant_scheduled_status_idx").on(table.tenantId, table.scheduledDate, table.status),
    index("orders_tenant_customer_created_idx").on(table.tenantId, table.customerId, table.createdAt),
    index("orders_tenant_payment_status_idx").on(table.tenantId, table.paymentStatus),
    uniqueIndex("orders_tenant_order_number_idx").on(table.tenantId, table.orderNumber),
  ],
).enableRLS();

export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;
