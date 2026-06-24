"use client";

import { AlertTriangle, ChevronDown, Clock3, CreditCard, Loader2, MapPin, Phone, Utensils } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, FormEvent } from "react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { createPaymentForOrder, createPaymentForSubscriptionCharge } from "@/actions/payment-allocation.actions";
import { updateOrderPrepStatus, updateSubscriptionPrepStatus } from "@/actions/prep-board.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { FulfillmentMode } from "@/lib/orders/order-options";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import type { PrepBoardRow, PrepBoardStatus } from "@/lib/prep-board/prep-board-data";
import { cn, formatINR } from "@/lib/utils";

type PrepBoardClientProps = {
  date: string;
  rows: PrepBoardRow[];
};

type KindFilter = "all" | "order" | "subscription";
type StatusFilter = "all" | PrepBoardStatus;

type PaymentDraft = {
  allocationAmount: string;
  amount: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  row: PrepBoardRow;
  status: PaymentStatus;
};

const orderStatuses = [
  { label: "Draft", value: "draft" },
  { label: "Confirmed", value: "confirmed" },
  { label: "In prep", value: "in_prep" },
  { label: "Ready", value: "ready" },
  { label: "Out for delivery", value: "out_for_delivery" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
] as const;

const subscriptionStatuses = [
  { label: "Scheduled", value: "scheduled" },
  { label: "Served", value: "served" },
  { label: "Skipped", value: "skipped" },
  { label: "Cancelled", value: "cancelled" },
] as const;

const allStatusOptions = [
  ...orderStatuses,
  ...subscriptionStatuses.filter((status) => status.value !== "cancelled"),
] as const;

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function statusVariant(status: PrepBoardStatus): ComponentProps<typeof Badge>["variant"] {
  if (status === "served" || status === "ready" || status === "delivered") {
    return "success";
  }

  if (status === "skipped" || status === "in_prep" || status === "out_for_delivery") {
    return "warning";
  }

  if (status === "cancelled") {
    return "destructive";
  }

  return "muted";
}

function paymentVariant(status: string): ComponentProps<typeof Badge>["variant"] {
  if (status === "paid") {
    return "success";
  }

  if (status === "partial") {
    return "warning";
  }

  if (status === "refunded" || status === "cancelled") {
    return "destructive";
  }

  return "muted";
}

function statusLabel(status: PrepBoardStatus) {
  const orderLabel = orderStatuses.find((option) => option.value === status)?.label;
  const subscriptionLabel = subscriptionStatuses.find((option) => option.value === status)?.label;

  return (
    orderLabel ??
    subscriptionLabel ??
    status
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

function fulfillmentModeLabel(mode: FulfillmentMode) {
  if (mode === "dine_in") {
    return "Dine-in";
  }

  return mode.charAt(0).toUpperCase() + mode.slice(1);
}

function timeSourceLabel(row: PrepBoardRow) {
  if (row.fulfillmentTimeSource === "requested") {
    return "requested";
  }

  if (row.fulfillmentTimeSource === "slot") {
    return row.slotName ? `slot · ${row.slotName}` : "slot";
  }

  return "created";
}

function statusOptionsFor(row: PrepBoardRow) {
  return row.kind === "order" ? orderStatuses : subscriptionStatuses;
}

function filterStatusOptions(kind: KindFilter) {
  if (kind === "order") {
    return orderStatuses;
  }

  if (kind === "subscription") {
    return subscriptionStatuses;
  }

  return allStatusOptions;
}

function positiveAmount(value: string | null | undefined) {
  return Math.max(0, Number(value ?? 0));
}

function splitQuantity(value: string) {
  const [quantity, ...unitParts] = value.split(" ");
  const amount = Number(quantity);

  return {
    amount: Number.isFinite(amount) ? amount : 0,
    unit: unitParts.join(" "),
  };
}

function batchSummary(rows: PrepBoardRow[]) {
  const groups = new Map<string, { amount: number; name: string; unit: string }>();

  for (const row of rows) {
    if (row.section !== "active") {
      continue;
    }

    for (const item of row.items) {
      const quantity = splitQuantity(item.quantity);
      const key = `${item.name}|${quantity.unit}`;
      const group = groups.get(key) ?? { amount: 0, name: item.name, unit: quantity.unit };
      group.amount += quantity.amount;
      groups.set(key, group);
    }
  }

  return Array.from(groups.values()).sort((left, right) => left.name.localeCompare(right.name));
}

function paymentLabel(row: PrepBoardRow) {
  if (!row.payment) {
    return "No payment";
  }

  if (!row.payment.targetId) {
    return row.payment.quickPayDisabledReason ? "No current charge" : "No payment";
  }

  return row.payment.status.charAt(0).toUpperCase() + row.payment.status.slice(1);
}

function paymentCanBeCreated(row: PrepBoardRow) {
  return (
    row.payment?.targetId &&
    row.payment.targetKind &&
    !row.payment.quickPayDisabledReason &&
    positiveAmount(row.payment.remainingAmount) > 0
  );
}

export function PrepBoardClient({ date, rows }: PrepBoardClientProps) {
  const router = useRouter();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const visibleRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          (kindFilter === "all" || row.kind === kindFilter) &&
          (statusFilter === "all" || row.status === statusFilter),
      ),
    [kindFilter, rows, statusFilter],
  );
  const activeRows = visibleRows.filter((row) => row.section === "active");
  const completedRows = visibleRows.filter((row) => row.section === "completed");
  const summary = batchSummary(visibleRows);
  const activeStatusOptions = filterStatusOptions(kindFilter);

  function toggleExpanded(rowId: string) {
    setExpandedIds((current) => {
      const next = new Set(current);

      if (next.has(rowId)) {
        next.delete(rowId);
      } else {
        next.add(rowId);
      }

      return next;
    });
  }

  function openPayment(row: PrepBoardRow) {
    const amount = row.payment?.remainingAmount ?? "0.00";

    setPaymentDraft({
      allocationAmount: amount,
      amount,
      method: "upi",
      notes: "",
      paidAt: "",
      row,
      status: "successful",
    });
  }

  async function updateStatus(row: PrepBoardRow, status: PrepBoardStatus) {
    if (row.status === status) {
      return;
    }

    const pendingId = `${row.id}-${status}`;
    setPendingKey(pendingId);

    try {
      if (row.kind === "order") {
        await updateOrderPrepStatus({
          orderId: row.entityId,
          status: status as (typeof orderStatuses)[number]["value"],
        });
      } else {
        if (!row.serviceId || !row.subscriptionId) {
          throw new Error("Subscription service details are missing.");
        }

        await updateSubscriptionPrepStatus({
          serviceDate: date,
          status: status as (typeof subscriptionStatuses)[number]["value"],
          subscriptionId: row.subscriptionId,
          subscriptionServiceId: row.serviceId,
        });
      }

      router.refresh();
      toast.success("Status updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Status could not be updated.");
    } finally {
      setPendingKey(null);
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!paymentDraft?.row.payment?.targetId || !paymentDraft.row.payment.targetKind) {
      return;
    }

    setPendingKey(`payment-${paymentDraft.row.id}`);

    try {
      const payload = {
        allocationAmount: paymentDraft.allocationAmount,
        amount: paymentDraft.amount,
        method: paymentDraft.method,
        notes: paymentDraft.notes,
        paidAt: paymentDraft.paidAt,
        provider: "",
        providerPaymentId: "",
        status: paymentDraft.status,
        upiRef: "",
      };

      if (paymentDraft.row.payment.targetKind === "order") {
        await createPaymentForOrder({
          ...payload,
          orderId: paymentDraft.row.payment.targetId,
        });
      } else {
        await createPaymentForSubscriptionCharge({
          ...payload,
          subscriptionChargeId: paymentDraft.row.payment.targetId,
        });
      }

      setPaymentDraft(null);
      router.refresh();
      toast.success("Payment recorded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be recorded.");
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <div className="grid gap-4">
      <section className="grid gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <p className="text-sm font-semibold text-foreground">Today&apos;s prep</p>
            <p className="text-sm text-muted-foreground">{date}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="justify-between" type="button" variant="outline">
                {statusFilter === "all" ? "All statuses" : statusLabel(statusFilter)}
                <ChevronDown aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Status filter</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setStatusFilter("all")}>All statuses</DropdownMenuItem>
              <DropdownMenuSeparator />
              {activeStatusOptions.map((status) => (
                <DropdownMenuItem key={status.value} onSelect={() => setStatusFilter(status.value)}>
                  {status.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Tabs
          onValueChange={(value) => {
            setKindFilter(value as KindFilter);
            setStatusFilter("all");
          }}
          value={kindFilter}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="order">Orders</TabsTrigger>
            <TabsTrigger value="subscription">Subscriptions</TabsTrigger>
          </TabsList>
        </Tabs>
      </section>

      {summary.length > 0 ? (
        <section className="grid gap-2 rounded-lg border border-border bg-card p-3 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Utensils aria-hidden="true" className="size-4 text-primary" />
            Batch summary
          </div>
          <div className="flex flex-wrap gap-2">
            {summary.slice(0, 8).map((item) => (
              <Badge key={`${item.name}-${item.unit}`} variant="outline">
                {item.amount.toLocaleString("en-IN")} {item.unit} {item.name}
              </Badge>
            ))}
            {summary.length > 8 ? <Badge variant="muted">+{summary.length - 8} more</Badge> : null}
          </div>
        </section>
      ) : null}

      {visibleRows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm font-bold text-muted-foreground">No prep items match this view</p>
        </div>
      ) : (
        <div className="grid gap-4">
          <PrepSection
            date={date}
            expandedIds={expandedIds}
            onOpenPayment={openPayment}
            onStatusChange={updateStatus}
            onToggleExpanded={toggleExpanded}
            pendingKey={pendingKey}
            rows={activeRows}
            title="Active prep"
          />

          {completedRows.length > 0 ? (
            <details className="group rounded-lg border border-border bg-card shadow-sm">
              <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 text-sm font-bold text-foreground">
                Completed / non-prep
                <Badge variant="muted">{completedRows.length}</Badge>
              </summary>
              <div className="grid gap-3 border-t border-border p-3">
                <PrepCards
                  date={date}
                  expandedIds={expandedIds}
                  onOpenPayment={openPayment}
                  onStatusChange={updateStatus}
                  onToggleExpanded={toggleExpanded}
                  pendingKey={pendingKey}
                  rows={completedRows}
                />
              </div>
            </details>
          ) : null}
        </div>
      )}

      <Drawer onOpenChange={(open) => (open ? undefined : setPaymentDraft(null))} open={paymentDraft !== null}>
        <DrawerContent className="h-[85dvh] md:h-dvh">
          {paymentDraft ? (
            <form className="flex min-h-0 flex-1 flex-col" onSubmit={submitPayment}>
              <DrawerHeader>
                <DrawerTitle>Record payment</DrawerTitle>
                <DrawerDescription>
                  {paymentDraft.row.title} · {paymentDraft.row.customerName}
                </DrawerDescription>
              </DrawerHeader>
              <DrawerBody className="grid content-start gap-3">
                <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                  <div className="grid gap-1">
                    <span className="text-xs font-bold uppercase text-muted-foreground">Remaining balance</span>
                    <span className="text-2xl font-bold text-foreground">{formatINR(paymentDraft.row.payment?.remainingAmount ?? "0")}</span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <span className="text-sm font-semibold text-foreground">Payment amount</span>
                      <input
                        className={inputClasses()}
                        min={0}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, amount: event.target.value } : draft))
                        }
                        required
                        step="0.01"
                        type="number"
                        value={paymentDraft.amount}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-sm font-semibold text-foreground">Allocation</span>
                      <input
                        className={inputClasses()}
                        max={paymentDraft.amount}
                        min={0}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, allocationAmount: event.target.value } : draft))
                        }
                        required
                        step="0.01"
                        type="number"
                        value={paymentDraft.allocationAmount}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-sm font-semibold text-foreground">Method</span>
                      <select
                        className={inputClasses()}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, method: event.target.value as PaymentMethod } : draft))
                        }
                        value={paymentDraft.method}
                      >
                        {paymentMethodOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-sm font-semibold text-foreground">Status</span>
                      <select
                        className={inputClasses()}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, status: event.target.value as PaymentStatus } : draft))
                        }
                        value={paymentDraft.status}
                      >
                        {paymentStatusOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1.5 sm:col-span-2">
                      <span className="text-sm font-semibold text-foreground">Paid at</span>
                      <input
                        className={inputClasses()}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, paidAt: event.target.value } : draft))
                        }
                        type="datetime-local"
                        value={paymentDraft.paidAt}
                      />
                    </label>
                    <label className="grid gap-1.5 sm:col-span-2">
                      <span className="text-sm font-semibold text-foreground">Notes</span>
                      <textarea
                        className={cn(inputClasses("min-h-24 py-2"), "resize-none")}
                        onChange={(event) =>
                          setPaymentDraft((draft) => (draft ? { ...draft, notes: event.target.value } : draft))
                        }
                        value={paymentDraft.notes}
                      />
                    </label>
                  </div>
                </div>
              </DrawerBody>
              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-card p-4 sm:flex-row sm:justify-end">
                <Button disabled={pendingKey !== null} onClick={() => setPaymentDraft(null)} type="button" variant="outline">
                  Cancel
                </Button>
                <Button disabled={pendingKey !== null} type="submit">
                  {pendingKey?.startsWith("payment-") ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
                  Record payment
                </Button>
              </div>
            </form>
          ) : null}
        </DrawerContent>
      </Drawer>
    </div>
  );
}

function PrepSection({
  date,
  expandedIds,
  onOpenPayment,
  onStatusChange,
  onToggleExpanded,
  pendingKey,
  rows,
  title,
}: {
  date: string;
  expandedIds: Set<string>;
  onOpenPayment: (row: PrepBoardRow) => void;
  onStatusChange: (row: PrepBoardRow, status: PrepBoardStatus) => Promise<void>;
  onToggleExpanded: (rowId: string) => void;
  pendingKey: string | null;
  rows: PrepBoardRow[];
  title: string;
}) {
  if (rows.length === 0) {
    return null;
  }

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{title}</h2>
        <Badge variant="muted">{rows.length}</Badge>
      </div>
      <PrepCards
        date={date}
        expandedIds={expandedIds}
        onOpenPayment={onOpenPayment}
        onStatusChange={onStatusChange}
        onToggleExpanded={onToggleExpanded}
        pendingKey={pendingKey}
        rows={rows}
      />
    </section>
  );
}

function PrepCards({
  date,
  expandedIds,
  onOpenPayment,
  onStatusChange,
  onToggleExpanded,
  pendingKey,
  rows,
}: {
  date: string;
  expandedIds: Set<string>;
  onOpenPayment: (row: PrepBoardRow) => void;
  onStatusChange: (row: PrepBoardRow, status: PrepBoardStatus) => Promise<void>;
  onToggleExpanded: (rowId: string) => void;
  pendingKey: string | null;
  rows: PrepBoardRow[];
}) {
  return (
    <div className="grid gap-3">
      {rows.map((row) => {
        const expanded = expandedIds.has(row.id);
        const missingPrepTime = row.items.some((item) => item.prepTimeMinutes === null);

        return (
          <article className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm" key={row.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link className="text-lg font-bold tracking-normal text-foreground hover:text-primary" href={row.href}>
                    {row.title}
                  </Link>
                  <Badge variant={row.kind === "subscription" ? "outline" : "muted"}>
                    {row.kind === "subscription" ? "Subscription" : "Order"}
                  </Badge>
                  <Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
                  <Badge variant={paymentVariant(row.payment?.status ?? "unpaid")}>{paymentLabel(row)}</Badge>
                </div>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{row.customerName}</p>
              </div>
              <div className="grid gap-1 text-right text-sm font-bold text-foreground">
                <span>{row.prepStartTime ? `Prep by ${row.prepStartTime}` : "Prep time missing"}</span>
                <span className="text-xs font-semibold text-muted-foreground">
                  Due {row.fulfillmentTime ?? "No time"} · {timeSourceLabel(row)}
                </span>
              </div>
            </div>

            {missingPrepTime ? (
              <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-700">
                <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                Some items do not have prep time set, so sorting may be less precise.
              </div>
            ) : null}

            <div className="grid gap-2">
              {row.items.map((item) => (
                <div className="rounded-lg border border-border bg-background p-3" key={item.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">{item.name}</p>
                      {item.optionsText ? <p className="mt-1 text-xs font-semibold text-muted-foreground">{item.optionsText}</p> : null}
                    </div>
                    <span className="shrink-0 text-sm font-bold text-muted-foreground">{item.quantity}</span>
                  </div>
                  {item.kitchenNote ? <p className="mt-1 text-xs font-semibold text-foreground">Kitchen: {item.kitchenNote}</p> : null}
                </div>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                <Clock3 aria-hidden="true" className="size-4" />
                <span>{fulfillmentModeLabel(row.fulfillmentMode)} · {date}</span>
                {row.prepTimeMinutes !== null ? <span>· {row.prepTimeMinutes} min prep</span> : null}
              </div>
              <StatusDropdown onStatusChange={onStatusChange} pendingKey={pendingKey} row={row} />
              {paymentCanBeCreated(row) ? (
                <Button
                  disabled={pendingKey !== null}
                  onClick={() => onOpenPayment(row)}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  <CreditCard aria-hidden="true" className="size-4" />
                  Record {formatINR(row.payment?.remainingAmount ?? "0")}
                </Button>
              ) : null}
            </div>

            <button
              className="min-h-10 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
              onClick={() => onToggleExpanded(row.id)}
              type="button"
            >
              {expanded ? "Hide details" : "Details"}
            </button>

            {expanded ? <PrepDetails row={row} /> : null}
          </article>
        );
      })}
    </div>
  );
}

function StatusDropdown({
  onStatusChange,
  pendingKey,
  row,
}: {
  onStatusChange: (row: PrepBoardRow, status: PrepBoardStatus) => Promise<void>;
  pendingKey: string | null;
  row: PrepBoardRow;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button disabled={pendingKey !== null} size="sm" type="button" variant="outline">
          {pendingKey?.startsWith(`${row.id}-`) ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          Status
          <ChevronDown aria-hidden="true" className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Change status</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {statusOptionsFor(row).map((status) => (
          <DropdownMenuItem
            disabled={row.status === status.value}
            key={status.value}
            onSelect={() => void onStatusChange(row, status.value)}
          >
            {status.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PrepDetails({ row }: { row: PrepBoardRow }) {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="grid gap-2 text-sm font-semibold text-muted-foreground">
        {row.customerPhone ? (
          <div className="flex items-center gap-2">
            <Phone aria-hidden="true" className="size-4" />
            <span>{row.customerPhone}</span>
          </div>
        ) : null}
        {row.addressText ? (
          <div className="flex items-start gap-2">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{row.addressText}</span>
          </div>
        ) : null}
      </div>

      {row.description ? <p className="text-sm leading-6 text-muted-foreground">{row.description}</p> : null}

      {row.payment ? (
        <div className="grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-4">
          <DetailTile label="Total" value={formatINR(row.payment.totalAmount)} />
          <DetailTile label="Allocated" value={formatINR(row.payment.allocatedAmount)} />
          <DetailTile label="Successful" value={formatINR(row.payment.successfulAmount)} />
          <DetailTile label="Remaining" value={formatINR(row.payment.remainingAmount)} />
          {row.payment.quickPayDisabledReason ? (
            <p className="text-xs font-semibold text-muted-foreground sm:col-span-4">
              {row.payment.quickPayDisabledReason}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-1 text-xs font-semibold text-muted-foreground">
        <span>{row.kind === "order" ? "Order" : "Subscription service"}</span>
        <span>Open full details from the title link to edit this {row.kind === "order" ? "order" : "subscription"}.</span>
      </div>
    </div>
  );
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1">
      <span className="text-xs font-bold uppercase text-muted-foreground">{label}</span>
      <span className="text-sm font-bold text-foreground">{value}</span>
    </div>
  );
}
