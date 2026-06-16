import { and, eq, sql } from "drizzle-orm";

import { db, documentNumberCounters, orders, subscriptions } from "@/lib/db";

type DbExecutor = Pick<typeof db, "insert" | "select">;

type DocumentEntityType = "order" | "subscription";

function toDisplayDatePart(value: string) {
  const [, month, day] = value.split("-");
  return `${month}${day}`;
}

function toScopeKey(value: string) {
  return value;
}

async function allocateDocumentSequence(
  executor: DbExecutor,
  tenantId: string,
  entityType: DocumentEntityType,
  scopeKey: string,
  initialNextValue: number,
) {
  const [row] = await executor
    .insert(documentNumberCounters)
    .values({ tenantId, entityType, scopeKey, nextValue: initialNextValue })
    .onConflictDoUpdate({
      target: [documentNumberCounters.tenantId, documentNumberCounters.entityType, documentNumberCounters.scopeKey],
      set: {
        nextValue: sql`${documentNumberCounters.nextValue} + 1`,
        updatedAt: sql`now()`,
      },
    })
    .returning({ allocatedValue: sql<number>`${documentNumberCounters.nextValue} - 1` });

  const allocatedValue = row?.allocatedValue;

  if (!allocatedValue) {
    throw new Error("Document number could not be allocated.");
  }

  return allocatedValue;
}

async function hasDocumentCounter(executor: DbExecutor, tenantId: string, entityType: DocumentEntityType, scopeKey: string) {
  const [row] = await executor
    .select({ nextValue: documentNumberCounters.nextValue })
    .from(documentNumberCounters)
    .where(
      and(
        eq(documentNumberCounters.tenantId, tenantId),
        eq(documentNumberCounters.entityType, entityType),
        eq(documentNumberCounters.scopeKey, scopeKey),
      ),
    )
    .limit(1);

  return Boolean(row);
}

async function currentMaxOrderSequence(executor: DbExecutor, tenantId: string, scheduledDate: string) {
  const pattern = `^O-${toDisplayDatePart(scheduledDate)}-([0-9]+)$`;
  const [row] = await executor
    .select({
      maxSequence: sql<number>`coalesce(max((substring(${orders.orderNumber} from ${pattern}))::integer), 0)`,
    })
    .from(orders)
    .where(and(eq(orders.tenantId, tenantId), eq(orders.scheduledDate, scheduledDate)));

  return Number(row?.maxSequence ?? 0);
}

async function currentMaxSubscriptionSequence(executor: DbExecutor, tenantId: string, startDate: string) {
  const pattern = `^S-${toDisplayDatePart(startDate)}-([0-9]+)$`;
  const [row] = await executor
    .select({
      maxSequence: sql<number>`coalesce(max((substring(${subscriptions.subscriptionNumber} from ${pattern}))::integer), 0)`,
    })
    .from(subscriptions)
    .where(and(eq(subscriptions.tenantId, tenantId), eq(subscriptions.startDate, startDate)));

  return Number(row?.maxSequence ?? 0);
}

export async function nextOrderNumber(executor: DbExecutor, tenantId: string, scheduledDate: string) {
  const scopeKey = toScopeKey(scheduledDate);
  const initialNextValue = (await hasDocumentCounter(executor, tenantId, "order", scopeKey))
    ? 2
    : (await currentMaxOrderSequence(executor, tenantId, scheduledDate)) + 2;
  const sequence = await allocateDocumentSequence(executor, tenantId, "order", scopeKey, initialNextValue);
  return `O-${toDisplayDatePart(scheduledDate)}-${String(sequence).padStart(3, "0")}`;
}

export async function nextSubscriptionNumber(executor: DbExecutor, tenantId: string, startDate: string) {
  const scopeKey = toScopeKey(startDate);
  const initialNextValue = (await hasDocumentCounter(executor, tenantId, "subscription", scopeKey))
    ? 2
    : (await currentMaxSubscriptionSequence(executor, tenantId, startDate)) + 2;
  const sequence = await allocateDocumentSequence(executor, tenantId, "subscription", scopeKey, initialNextValue);
  return `S-${toDisplayDatePart(startDate)}-${String(sequence).padStart(3, "0")}`;
}
