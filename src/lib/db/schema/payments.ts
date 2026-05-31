import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { customers } from "./customers";
import { orders } from "./orders";
import { subscriptionCharges } from "./subscriptions";
import { tenants } from "./tenants";

export const paymentMethodEnum = pgEnum("payment_method", [
  "upi",
  "cash",
  "bank",
  "bank_transfer",
  "card",
  "wallet",
  "other",
]);
export const paymentRecordStatusEnum = pgEnum("payment_record_status", [
  "pending",
  "successful",
  "failed",
  "refunded",
]);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").notNull().references(() => customers.id),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull(),
    status: paymentRecordStatusEnum("status").notNull().default("successful"),
    upiRef: text("upi_ref"),
    provider: text("provider"),
    providerPaymentId: text("provider_payment_id"),
    notes: text("notes"),
    paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("payments_tenant_customer_paid_at_idx").on(table.tenantId, table.customerId, table.paidAt),
    index("payments_tenant_status_idx").on(table.tenantId, table.status),
  ],
).enableRLS();

export const paymentAllocations = pgTable(
  "payment_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id").notNull().references(() => payments.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
    subscriptionChargeId: uuid("subscription_charge_id"),
    amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("payment_allocations_tenant_payment_idx").on(table.tenantId, table.paymentId),
    index("payment_allocations_tenant_order_idx").on(table.tenantId, table.orderId),
    index("payment_allocations_tenant_subscription_charge_idx").on(
      table.tenantId,
      table.subscriptionChargeId,
    ),
    check(
      "payment_allocations_single_target_chk",
      sql`(${table.orderId} is not null and ${table.subscriptionChargeId} is null) or (${table.orderId} is null and ${table.subscriptionChargeId} is not null)`,
    ),
    foreignKey({
      name: "payment_allocations_subscription_charge_fk",
      columns: [table.subscriptionChargeId],
      foreignColumns: [subscriptionCharges.id],
    }).onDelete("cascade"),
  ],
).enableRLS();

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type PaymentAllocation = typeof paymentAllocations.$inferSelect;
export type NewPaymentAllocation = typeof paymentAllocations.$inferInsert;
