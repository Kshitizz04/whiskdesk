import { integer, primaryKey, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

export const documentNumberCounters = pgTable(
  "document_number_counters",
  {
    tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    scopeKey: text("scope_key").notNull(),
    nextValue: integer("next_value").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      columns: [table.tenantId, table.entityType, table.scopeKey],
      name: "document_number_counters_pk",
    }),
  ],
).enableRLS();

export type DocumentNumberCounter = typeof documentNumberCounters.$inferSelect;
export type NewDocumentNumberCounter = typeof documentNumberCounters.$inferInsert;
