import { numeric, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { orders } from "./orders";

export const paymentMethodEnum = pgEnum("payment_method", ["upi", "cash", "bank"]);

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  method: paymentMethodEnum("method").notNull(),
  upiRef: text("upi_ref"),
  paidAt: timestamp("paid_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
