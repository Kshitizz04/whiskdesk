"use client";

import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  CreditCard,
  Filter,
  Loader2,
  MapPin,
  MoreHorizontal,
  Phone,
  RefreshCcw,
  Settings2,
  StickyNote,
  Truck,
  Utensils,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps, FormEvent, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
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
import type { FulfillmentMode } from "@/lib/orders/order-options";
import {
  fulfillmentModeOptions,
  orderPaymentStatusOptions,
  orderSourceOptions,
  type OrderPaymentStatus,
  type OrderSource,
} from "@/lib/orders/order-options";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import type { PrepBoardRow, PrepBoardSlotOption, PrepBoardStatus } from "@/lib/prep-board/prep-board-data";
import { cn, formatINR } from "@/lib/utils";

type PrepBoardClientProps = {
  date: string;
  rows: PrepBoardRow[];
  slots: PrepBoardSlotOption[];
  timezone: string;
};

type KindFilter = "all" | "order" | "subscription";
type HasNotesFilter = "any" | "yes" | "no";
type BatchWindow = "30" | "60" | "slot";
type CardDensity = "comfortable" | "compact";
type DeliveredVisibility = "show" | "collapse" | "hide";
type AutoRefresh = "off" | "30" | "60";
type ColumnKey = "confirmed" | "in_prep" | "ready" | "out_for_delivery" | "delivered";

type FilterState = {
  fulfillmentMode: FulfillmentMode | "all";
  hasNotes: HasNotesFilter;
  kind: KindFilter;
  paymentStatus: OrderPaymentStatus | "cancelled" | "all";
  slotId: string;
  source: OrderSource | "all";
};

type BoardSettings = {
  autoRefresh: AutoRefresh;
  batchWindow: BatchWindow;
  density: CardDensity;
  deliveredVisibility: DeliveredVisibility;
};

type PaymentDraft = {
  allocationAmount: string;
  amount: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  row: PrepBoardRow;
  status: PaymentStatus;
};

type BatchItem = {
  amount: number;
  name: string;
  orderCount: number;
  readyCount: number;
  startedCount: number;
  unit: string;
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

const columns: Array<{ description: string; key: ColumnKey; label: string }> = [
  { description: "Upcoming and unscheduled", key: "confirmed", label: "Confirmed" },
  { description: "Being prepared", key: "in_prep", label: "In prep" },
  { description: "Ready for pickup/delivery", key: "ready", label: "Ready" },
  { description: "On the way", key: "out_for_delivery", label: "Out" },
  { description: "Completed today", key: "delivered", label: "Done" },
];

const defaultFilters: FilterState = {
  fulfillmentMode: "all",
  hasNotes: "any",
  kind: "all",
  paymentStatus: "all",
  slotId: "all",
  source: "all",
};

const defaultSettings: BoardSettings = {
  autoRefresh: "off",
  batchWindow: "60",
  density: "comfortable",
  deliveredVisibility: "collapse",
};

const paymentFilterOptions = [
  { label: "All payments", value: "all" },
  ...orderPaymentStatusOptions,
  { label: "Cancelled", value: "cancelled" },
];

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function selectClasses(className?: string) {
  return cn(inputClasses("appearance-none pr-9"), className);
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

  return "outline";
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

function paymentLabel(row: PrepBoardRow) {
  if (!row.payment) {
    return "No payment";
  }

  if (!row.payment.targetId) {
    return row.payment.quickPayDisabledReason ? "No charge" : "No payment";
  }

  return row.payment.status.charAt(0).toUpperCase() + row.payment.status.slice(1);
}

function positiveAmount(value: string | null | undefined) {
  return Math.max(0, Number(value ?? 0));
}

function paymentCanBeCreated(row: PrepBoardRow) {
  return (
    row.payment?.targetId &&
    row.payment.targetKind &&
    !row.payment.quickPayDisabledReason &&
    positiveAmount(row.payment.remainingAmount) > 0
  );
}

function statusOptionsFor(row: PrepBoardRow) {
  return row.kind === "order" ? orderStatuses : subscriptionStatuses;
}

function columnForStatus(status: PrepBoardStatus): ColumnKey | null {
  if (status === "draft" || status === "confirmed" || status === "scheduled") {
    return "confirmed";
  }

  if (status === "in_prep" || status === "ready" || status === "out_for_delivery" || status === "delivered") {
    return status;
  }

  if (status === "served") {
    return "delivered";
  }

  return null;
}

function nextStatusFor(row: PrepBoardRow): { label: string; status: PrepBoardStatus } | null {
  if (row.kind === "subscription") {
    return row.status === "scheduled" ? { label: "Serve", status: "served" } : null;
  }

  if (row.status === "draft" || row.status === "confirmed") {
    return { label: "Start prep", status: "in_prep" };
  }

  if (row.status === "in_prep") {
    return { label: "Mark ready", status: "ready" };
  }

  if (row.status === "ready") {
    return row.fulfillmentMode === "delivery"
      ? { label: "Mark out for delivery", status: "out_for_delivery" }
      : { label: "Mark delivered", status: "delivered" };
  }

  if (row.status === "out_for_delivery") {
    return { label: "Mark delivered", status: "delivered" };
  }

  return null;
}

function minutesFromTime(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const [hours, minutes] = value.slice(0, 5).split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  return hours * 60 + minutes;
}

function isWithinWindow(value: number, start: number, end: number) {
  if (start <= end) {
    return value >= start && value <= end;
  }

  return value >= start || value <= end;
}

function localTimeInTimezone(timezone: string, value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hourCycle: "h23",
    minute: "2-digit",
    timeZone: timezone,
  }).formatToParts(value);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.hour}:${values.minute}`;
}

function formatClock(value: string | null | undefined) {
  const minutes = minutesFromTime(value);

  if (minutes === null) {
    return "No time";
  }

  const hours24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;

  return `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

function formatDateLabel(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    weekday: "short",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function splitQuantity(value: string) {
  const [quantity, ...unitParts] = value.split(" ");
  const amount = Number(quantity);

  return {
    amount: Number.isFinite(amount) ? amount : 0,
    unit: unitParts.join(" "),
  };
}

function formatQuantity(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

function sanitizePhone(value: string | null) {
  if (!value) {
    return null;
  }

  const digits = value.replace(/\D/g, "");
  return digits || null;
}

function rowSort(left: PrepBoardRow, right: PrepBoardRow) {
  const leftPrep = minutesFromTime(left.prepStartTime) ?? Number.MAX_SAFE_INTEGER;
  const rightPrep = minutesFromTime(right.prepStartTime) ?? Number.MAX_SAFE_INTEGER;

  if (leftPrep !== rightPrep) {
    return leftPrep - rightPrep;
  }

  const leftFulfillment = minutesFromTime(left.fulfillmentTime) ?? Number.MAX_SAFE_INTEGER;
  const rightFulfillment = minutesFromTime(right.fulfillmentTime) ?? Number.MAX_SAFE_INTEGER;

  if (leftFulfillment !== rightFulfillment) {
    return leftFulfillment - rightFulfillment;
  }

  return left.createdAt.localeCompare(right.createdAt);
}

function matchesFilters(row: PrepBoardRow, filters: FilterState) {
  if (filters.kind !== "all" && row.kind !== filters.kind) {
    return false;
  }

  if (filters.fulfillmentMode !== "all" && row.fulfillmentMode !== filters.fulfillmentMode) {
    return false;
  }

  if (filters.slotId !== "all") {
    if (filters.slotId === "none") {
      if (row.slotId || row.slotName) {
        return false;
      }
    } else if (row.slotId !== filters.slotId) {
      return false;
    }
  }

  if (filters.paymentStatus !== "all" && row.payment?.status !== filters.paymentStatus) {
    return false;
  }

  if (filters.source !== "all" && row.kind === "order" && row.source !== filters.source) {
    return false;
  }

  if (filters.hasNotes === "yes" && !row.hasNotes) {
    return false;
  }

  if (filters.hasNotes === "no" && row.hasNotes) {
    return false;
  }

  return true;
}

function batchSummary(rows: PrepBoardRow[]) {
  const groups = new Map<string, BatchItem>();

  for (const row of rows) {
    for (const item of row.items) {
      const quantity = splitQuantity(item.quantity);
      const key = `${item.name}|${quantity.unit}`;
      const group = groups.get(key) ?? {
        amount: 0,
        name: item.name,
        orderCount: 0,
        readyCount: 0,
        startedCount: 0,
        unit: quantity.unit,
      };

      group.amount += quantity.amount;
      group.orderCount += 1;

      if (row.status === "ready" || row.status === "out_for_delivery") {
        group.readyCount += 1;
      }

      if (row.status === "in_prep") {
        group.startedCount += 1;
      }

      groups.set(key, group);
    }
  }

  return Array.from(groups.values()).sort((left, right) => right.amount - left.amount || left.name.localeCompare(right.name));
}

function currentSlot(slots: PrepBoardSlotOption[], nowMinutes: number) {
  return slots.find((slot) => {
    const start = minutesFromTime(slot.startTime);
    const end = minutesFromTime(slot.endTime);

    return start !== null && end !== null && isWithinWindow(nowMinutes, start, end);
  });
}

function rowsInBatchWindow(rows: PrepBoardRow[], settings: BoardSettings, slots: PrepBoardSlotOption[], nowMinutes: number) {
  const activeSlot = currentSlot(slots, nowMinutes);
  const windowMinutes = settings.batchWindow === "30" ? 30 : 60;
  const start = nowMinutes - windowMinutes;
  const end = nowMinutes + windowMinutes;

  return rows.filter((row) => {
    if (!["confirmed", "scheduled", "in_prep", "ready", "out_for_delivery"].includes(row.status)) {
      return false;
    }

    const fulfillmentMinutes = minutesFromTime(row.fulfillmentTime ?? row.slotStartTime);

    if (fulfillmentMinutes === null) {
      return false;
    }

    if (settings.batchWindow === "slot" && activeSlot) {
      const slotStart = minutesFromTime(activeSlot.startTime);
      const slotEnd = minutesFromTime(activeSlot.endTime);

      return slotStart !== null && slotEnd !== null && isWithinWindow(fulfillmentMinutes, slotStart, slotEnd);
    }

    return fulfillmentMinutes >= start && fulfillmentMinutes <= end;
  });
}

function batchWindowLabel(settings: BoardSettings, slots: PrepBoardSlotOption[], nowMinutes: number) {
  const now = `${String(Math.floor(nowMinutes / 60)).padStart(2, "0")}:${String(nowMinutes % 60).padStart(2, "0")}`;
  const activeSlot = currentSlot(slots, nowMinutes);

  if (settings.batchWindow === "slot" && activeSlot) {
    return `${activeSlot.name} slot - ${formatClock(activeSlot.startTime)} - ${formatClock(activeSlot.endTime)}`;
  }

  const size = settings.batchWindow === "30" ? 30 : 60;
  const start = (nowMinutes - size + 1440) % 1440;
  const end = (nowMinutes + size) % 1440;
  const startTime = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
  const endTime = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;

  return `${formatClock(startTime)} - ${formatClock(endTime)} - now ${formatClock(now)}`;
}

export function PrepBoardClient({ date, rows, slots, timezone }: PrepBoardClientProps) {
  const router = useRouter();
  const [activeMobileColumn, setActiveMobileColumn] = useState<ColumnKey>("confirmed");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [settings, setSettings] = useState<BoardSettings>(defaultSettings);
  const [settingsDrawerOpen, setSettingsDrawerOpen] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (settings.autoRefresh === "off") {
      return undefined;
    }

    const timer = window.setInterval(() => router.refresh(), Number(settings.autoRefresh) * 1000);
    return () => window.clearInterval(timer);
  }, [router, settings.autoRefresh]);

  const nowTime = localTimeInTimezone(timezone, now);
  const nowMinutes = minutesFromTime(nowTime) ?? 0;
  const filteredRows = useMemo(
    () => rows.filter((row) => matchesFilters(row, filters)).sort(rowSort),
    [filters, rows],
  );
  const rowsByColumn = useMemo(() => {
    const groups: Record<ColumnKey, PrepBoardRow[]> = {
      confirmed: [],
      delivered: [],
      in_prep: [],
      out_for_delivery: [],
      ready: [],
    };

    for (const row of filteredRows) {
      const column = columnForStatus(row.status);

      if (column) {
        groups[column].push(row);
      }
    }

    return groups;
  }, [filteredRows]);
  const visibleColumns = columns.filter((column) => settings.deliveredVisibility !== "hide" || column.key !== "delivered");
  const batchRows = rowsInBatchWindow(filteredRows, settings, slots, nowMinutes);
  const summary = batchSummary(batchRows);
  const lateRows = filteredRows.filter((row) => {
    const column = columnForStatus(row.status);
    const due = minutesFromTime(row.fulfillmentTime);

    return column !== null && column !== "delivered" && due !== null && due < nowMinutes;
  });
  const activeTicketCount = visibleColumns.reduce((count, column) => count + rowsByColumn[column.key].length, 0);
  const unpaidAmount = filteredRows.reduce((total, row) => {
    if (row.payment?.status === "unpaid" || row.payment?.status === "partial") {
      return total + positiveAmount(row.payment.remainingAmount);
    }

    return total;
  }, 0);

  function setFilter<Key extends keyof FilterState>(key: Key, value: FilterState[Key]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function setBoardSetting<Key extends keyof BoardSettings>(key: Key, value: BoardSettings[Key]) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function changeDate(value: string) {
    router.push(value ? `/prep-board?date=${encodeURIComponent(value)}` : "/prep-board");
  }

  function resetFilters() {
    setFilters(defaultFilters);
  }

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
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-normal text-foreground">Prep Board</h2>
              <Badge variant="outline">{formatDateLabel(date)}</Badge>
            </div>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              {activeTicketCount} tickets visible - last refreshed {formatClock(nowTime)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
            <label className="relative col-span-2 sm:col-span-1">
              <CalendarDays
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <input className={inputClasses("pl-9")} onChange={(event) => changeDate(event.target.value)} type="date" value={date} />
            </label>
            <Button className="md:hidden" onClick={() => setFilterDrawerOpen(true)} type="button" variant="outline">
              <Filter aria-hidden="true" className="size-4" />
              Filters
            </Button>
            <Button className="md:hidden" onClick={() => setSettingsDrawerOpen(true)} type="button" variant="outline">
              <Settings2 aria-hidden="true" className="size-4" />
              Board
            </Button>
            <Button className="hidden md:inline-flex" onClick={() => setFilterDrawerOpen(true)} type="button" variant="outline">
              <Filter aria-hidden="true" className="size-4" />
              Filters
            </Button>
            <Button className="hidden md:inline-flex" onClick={() => setSettingsDrawerOpen(true)} type="button" variant="outline">
              <Settings2 aria-hidden="true" className="size-4" />
              Board settings
            </Button>
            <Button onClick={() => router.refresh()} type="button" variant="outline">
              <RefreshCcw aria-hidden="true" className="size-4" />
              Refresh
            </Button>
          </div>
        </div>

        <div className="hidden gap-2 md:grid md:grid-cols-3 xl:grid-cols-6">
          <FilterFields filters={filters} onChange={setFilter} slots={slots} />
        </div>
      </section>

      <section className="grid gap-3 rounded-lg border border-accent/20 bg-[color-mix(in_srgb,var(--accent)_7%,white)] p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-card text-accent ring-1 ring-border">
              <Utensils aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-foreground">Current prep window</h2>
              <p className="truncate text-xs font-semibold text-muted-foreground">{batchWindowLabel(settings, slots, nowMinutes)}</p>
            </div>
          </div>
          <Badge variant="outline">{batchRows.length} tickets</Badge>
        </div>

        {summary.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {summary.slice(0, 8).map((item) => (
              <div className="rounded-lg border border-border bg-card p-3 shadow-sm" key={`${item.name}-${item.unit}`}>
                <p className="truncate text-sm font-bold text-foreground">
                  {formatQuantity(item.amount)} {item.unit} {item.name}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
                  <span>{item.orderCount} tickets</span>
                  {item.startedCount > 0 ? <span className="text-amber-700">In prep {item.startedCount}</span> : null}
                  {item.readyCount > 0 ? <span className="text-emerald-700">Ready {item.readyCount}</span> : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border bg-card p-4 text-sm font-semibold text-muted-foreground">
            No prep items fall inside this window.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MetricTile label="Active tickets" value={String(activeTicketCount)} />
          <MetricTile label="Late" tone="danger" value={String(lateRows.length)} />
          <MetricTile label="Delivery" tone="accent" value={String(filteredRows.filter((row) => row.fulfillmentMode === "delivery").length)} />
          <MetricTile label="Unpaid" tone="warning" value={formatINR(unpaidAmount)} />
        </div>
      </section>

      <MobileColumnPicker
        activeColumn={activeMobileColumn}
        columns={visibleColumns}
        onChange={setActiveMobileColumn}
        rowsByColumn={rowsByColumn}
      />

      {filteredRows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center shadow-sm">
          <p className="text-sm font-bold text-muted-foreground">No prep tickets match these filters.</p>
          <Button className="mt-3" onClick={resetFilters} type="button" variant="outline">
            Reset filters
          </Button>
        </div>
      ) : (
        <>
          <div className="hidden min-w-0 gap-3 overflow-x-auto pb-2 md:grid md:auto-cols-[18rem] md:grid-flow-col xl:grid-flow-row xl:grid-cols-5">
            {visibleColumns.map((column) => (
              <BoardColumn
                column={column}
                date={date}
                density={settings.density}
                expandedIds={expandedIds}
                isCollapsed={column.key === "delivered" && settings.deliveredVisibility === "collapse"}
                key={column.key}
                onOpenPayment={openPayment}
                onStatusChange={updateStatus}
                onToggleExpanded={toggleExpanded}
                pendingKey={pendingKey}
                rows={rowsByColumn[column.key]}
              />
            ))}
          </div>

          <div className="grid gap-3 md:hidden">
            {visibleColumns
              .filter((column) => column.key === activeMobileColumn)
              .map((column) => (
                <BoardColumn
                  column={column}
                  date={date}
                  density={settings.density}
                  expandedIds={expandedIds}
                  isCollapsed={false}
                  key={column.key}
                  onOpenPayment={openPayment}
                  onStatusChange={updateStatus}
                  onToggleExpanded={toggleExpanded}
                  pendingKey={pendingKey}
                  rows={rowsByColumn[column.key]}
                />
              ))}
          </div>
        </>
      )}

      <Drawer onOpenChange={setFilterDrawerOpen} open={filterDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Refine the kitchen queue without changing the date.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="grid content-start gap-3">
            <FilterFields filters={filters} onChange={setFilter} slots={slots} />
            <Button onClick={resetFilters} type="button" variant="outline">
              Reset filters
            </Button>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <Drawer onOpenChange={setSettingsDrawerOpen} open={settingsDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Board settings</DrawerTitle>
            <DrawerDescription>Control batching, density, delivered tickets, and refresh.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="grid content-start gap-3">
            <SettingsFields onChange={setBoardSetting} settings={settings} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <Drawer onOpenChange={(open) => (open ? undefined : setPaymentDraft(null))} open={paymentDraft !== null}>
        <DrawerContent className="h-[85dvh] md:h-dvh">
          {paymentDraft ? (
            <form className="flex min-h-0 flex-1 flex-col" onSubmit={submitPayment}>
              <DrawerHeader>
                <DrawerTitle>Record payment</DrawerTitle>
                <DrawerDescription>
                  {paymentDraft.row.title} - {paymentDraft.row.customerName}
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
                      <FieldLabel>Payment amount</FieldLabel>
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
                      <FieldLabel>Allocation</FieldLabel>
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
                      <FieldLabel>Method</FieldLabel>
                      <select
                        className={selectClasses()}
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
                      <FieldLabel>Status</FieldLabel>
                      <select
                        className={selectClasses()}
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
                      <FieldLabel>Paid at</FieldLabel>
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
                      <FieldLabel>Notes</FieldLabel>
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

function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

function SelectShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  );
}

function FilterFields({
  filters,
  onChange,
  slots,
}: {
  filters: FilterState;
  onChange: <Key extends keyof FilterState>(key: Key, value: FilterState[Key]) => void;
  slots: PrepBoardSlotOption[];
}) {
  return (
    <>
      <label className="grid gap-1.5">
        <FieldLabel>Fulfillment</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("fulfillmentMode", event.target.value as FilterState["fulfillmentMode"])}
            value={filters.fulfillmentMode}
          >
            <option value="all">All fulfillment</option>
            {fulfillmentModeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Slot</FieldLabel>
        <SelectShell>
          <select className={selectClasses()} onChange={(event) => onChange("slotId", event.target.value)} value={filters.slotId}>
            <option value="all">All slots</option>
            <option value="none">No slot</option>
            {slots.map((slot) => (
              <option key={slot.id} value={slot.id}>
                {slot.name}
              </option>
            ))}
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Payment</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("paymentStatus", event.target.value as FilterState["paymentStatus"])}
            value={filters.paymentStatus}
          >
            {paymentFilterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Source</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("source", event.target.value as FilterState["source"])}
            value={filters.source}
          >
            <option value="all">All sources</option>
            {orderSourceOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Has notes</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("hasNotes", event.target.value as HasNotesFilter)}
            value={filters.hasNotes}
          >
            <option value="any">Any</option>
            <option value="yes">Has notes</option>
            <option value="no">No notes</option>
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Type</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("kind", event.target.value as KindFilter)}
            value={filters.kind}
          >
            <option value="all">Orders and services</option>
            <option value="order">Orders</option>
            <option value="subscription">Subscription services</option>
          </select>
        </SelectShell>
      </label>
    </>
  );
}

function SettingsFields({
  onChange,
  settings,
}: {
  onChange: <Key extends keyof BoardSettings>(key: Key, value: BoardSettings[Key]) => void;
  settings: BoardSettings;
}) {
  return (
    <>
      <label className="grid gap-1.5">
        <FieldLabel>Batch window</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("batchWindow", event.target.value as BatchWindow)}
            value={settings.batchWindow}
          >
            <option value="30">+/- 30 min</option>
            <option value="60">+/- 60 min</option>
            <option value="slot">Current slot</option>
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Card density</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("density", event.target.value as CardDensity)}
            value={settings.density}
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Delivered column</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("deliveredVisibility", event.target.value as DeliveredVisibility)}
            value={settings.deliveredVisibility}
          >
            <option value="show">Show</option>
            <option value="collapse">Collapse</option>
            <option value="hide">Hide</option>
          </select>
        </SelectShell>
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Auto-refresh</FieldLabel>
        <SelectShell>
          <select
            className={selectClasses()}
            onChange={(event) => onChange("autoRefresh", event.target.value as AutoRefresh)}
            value={settings.autoRefresh}
          >
            <option value="off">Off</option>
            <option value="30">30 sec</option>
            <option value="60">1 min</option>
          </select>
        </SelectShell>
      </label>
    </>
  );
}

function MetricTile({
  label,
  tone = "default",
  value,
}: {
  label: string;
  tone?: "accent" | "danger" | "default" | "warning";
  value: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-3 shadow-sm">
      <p
        className={cn(
          "text-xl font-bold text-foreground",
          tone === "accent" && "text-primary",
          tone === "danger" && "text-destructive",
          tone === "warning" && "text-amber-700",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs font-semibold text-muted-foreground">{label}</p>
    </div>
  );
}

function MobileColumnPicker({
  activeColumn,
  columns: visibleColumns,
  onChange,
  rowsByColumn,
}: {
  activeColumn: ColumnKey;
  columns: Array<{ key: ColumnKey; label: string }>;
  onChange: (column: ColumnKey) => void;
  rowsByColumn: Record<ColumnKey, PrepBoardRow[]>;
}) {
  return (
    <div className="sticky top-20 z-20 -mx-4 border-y border-border bg-background/95 px-4 py-2 backdrop-blur md:hidden">
      <div
        className="grid overflow-hidden rounded-lg border border-border bg-card shadow-sm"
        style={{ gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(0, 1fr))` }}
      >
        {visibleColumns.map((column) => {
          const active = activeColumn === column.key;

          return (
            <button
              className={cn(
                "grid min-h-14 place-items-center gap-0.5 border-r border-border px-1 text-xs font-bold text-muted-foreground last:border-r-0",
                active && "bg-muted text-primary",
              )}
              key={column.key}
              onClick={() => onChange(column.key)}
              type="button"
            >
              <span className="truncate">{column.label}</span>
              <Badge className="min-h-5 px-1.5 text-[0.68rem]" variant={active ? "default" : "muted"}>
                {rowsByColumn[column.key].length}
              </Badge>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BoardColumn({
  column,
  date,
  density,
  expandedIds,
  isCollapsed,
  onOpenPayment,
  onStatusChange,
  onToggleExpanded,
  pendingKey,
  rows,
}: {
  column: { description: string; key: ColumnKey; label: string };
  date: string;
  density: CardDensity;
  expandedIds: Set<string>;
  isCollapsed: boolean;
  onOpenPayment: (row: PrepBoardRow) => void;
  onStatusChange: (row: PrepBoardRow, status: PrepBoardStatus) => Promise<void>;
  onToggleExpanded: (rowId: string) => void;
  pendingKey: string | null;
  rows: PrepBoardRow[];
}) {
  if (isCollapsed) {
    return (
      <section className="grid h-fit min-w-0 gap-3 rounded-lg border border-border bg-card/70 p-3 shadow-sm">
        <ColumnHeader column={column} count={rows.length} />
        <div className="rounded-lg border border-dashed border-border bg-background p-4 text-center">
          <p className="text-sm font-bold text-muted-foreground">{rows.length} delivered tickets collapsed</p>
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "grid h-fit min-w-0 gap-3 rounded-lg border border-border bg-card/70 p-3 shadow-sm",
        column.key === "in_prep" && "bg-amber-50/45",
        column.key === "ready" && "bg-emerald-50/45",
        column.key === "out_for_delivery" && "bg-indigo-50/45",
      )}
    >
      <ColumnHeader column={column} count={rows.length} />
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-4 text-center">
          <p className="text-sm font-bold text-muted-foreground">No tickets</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <PrepTicketCard
              date={date}
              density={density}
              expanded={expandedIds.has(row.id)}
              key={row.id}
              onOpenPayment={onOpenPayment}
              onStatusChange={onStatusChange}
              onToggleExpanded={onToggleExpanded}
              pendingKey={pendingKey}
              row={row}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ColumnHeader({ column, count }: { column: { description: string; label: string }; count: number }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-sm font-bold text-foreground">{column.label}</h2>
          <Badge variant="muted">{count}</Badge>
        </div>
        <p className="mt-0.5 text-xs font-semibold text-muted-foreground">{column.description}</p>
      </div>
      <Button aria-label={`${column.label} menu`} size="icon" type="button" variant="ghost">
        <MoreHorizontal aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}

function PrepTicketCard({
  date,
  density,
  expanded,
  onOpenPayment,
  onStatusChange,
  onToggleExpanded,
  pendingKey,
  row,
}: {
  date: string;
  density: CardDensity;
  expanded: boolean;
  onOpenPayment: (row: PrepBoardRow) => void;
  onStatusChange: (row: PrepBoardRow, status: PrepBoardStatus) => Promise<void>;
  onToggleExpanded: (rowId: string) => void;
  pendingKey: string | null;
  row: PrepBoardRow;
}) {
  const compact = density === "compact";
  const nextStatus = nextStatusFor(row);
  const pending = pendingKey?.startsWith(`${row.id}-`) ?? false;
  const phone = sanitizePhone(row.customerPhone);
  const itemPreview = compact ? row.items.slice(0, 2) : row.items.slice(0, 4);
  const missingPrepTime = row.items.some((item) => item.prepTimeMinutes === null);

  return (
    <article className={cn("grid gap-3 rounded-lg border border-border bg-card shadow-sm", compact ? "p-3" : "p-4")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Badge className="mb-2" variant="outline">
            {formatClock(row.fulfillmentTime)}
          </Badge>
          <Link className="block truncate text-base font-bold text-foreground hover:text-primary" href={row.href}>
            {row.title}
          </Link>
          <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{row.customerName}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {phone ? (
            <>
              <a
                aria-label={`Call ${row.customerName}`}
                className="inline-flex size-11 items-center justify-center rounded-lg bg-muted text-foreground transition-colors hover:bg-border"
                href={`tel:${phone}`}
              >
                <Phone aria-hidden="true" className="size-4" />
              </a>
              <a
                aria-label={`WhatsApp ${row.customerName}`}
                className="inline-flex size-11 items-center justify-center rounded-lg bg-muted text-foreground transition-colors hover:bg-border"
                href={`https://wa.me/${phone}`}
                rel="noreferrer"
                target="_blank"
              >
                <StickyNote aria-hidden="true" className="size-4" />
              </a>
            </>
          ) : null}
          <StatusDropdown onStatusChange={onStatusChange} pendingKey={pendingKey} row={row} />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
        <Badge variant="outline">{row.kind === "subscription" ? "Subscription" : row.source ?? "Order"}</Badge>
        <Badge variant="muted">{fulfillmentModeLabel(row.fulfillmentMode)}</Badge>
        <Badge variant={paymentVariant(row.payment?.status ?? "unpaid")}>{paymentLabel(row)}</Badge>
        {row.hasNotes ? <Badge variant="warning">Notes</Badge> : null}
      </div>

      {missingPrepTime && !compact ? (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-700">
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          Some items do not have prep time set.
        </div>
      ) : null}

      <div className="grid gap-1.5">
        {itemPreview.map((item) => (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm" key={item.id}>
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{item.name}</p>
              {!compact && item.optionsText ? <p className="truncate text-xs font-semibold text-muted-foreground">{item.optionsText}</p> : null}
            </div>
            <span className="font-bold text-muted-foreground">{item.quantity}</span>
            {!compact && item.kitchenNote ? (
              <p className="col-span-2 rounded-md bg-destructive-muted px-2 py-1 text-xs font-semibold text-destructive">
                {item.kitchenNote}
              </p>
            ) : null}
          </div>
        ))}
        {row.items.length > itemPreview.length ? (
          <p className="text-xs font-semibold text-muted-foreground">+ {row.items.length - itemPreview.length} more items</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
        <Clock3 aria-hidden="true" className="size-4" />
        <span>{row.slotName ?? "No slot"}</span>
        {row.prepStartTime ? <span>Prep by {formatClock(row.prepStartTime)}</span> : null}
      </div>

      <div className="grid gap-2">
        {nextStatus ? (
          <Button disabled={pendingKey !== null} onClick={() => void onStatusChange(row, nextStatus.status)} size="sm" type="button">
            {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
            {nextStatus.label}
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
        {paymentCanBeCreated(row) ? (
          <Button disabled={pendingKey !== null} onClick={() => onOpenPayment(row)} size="sm" type="button" variant="secondary">
            <CreditCard aria-hidden="true" className="size-4" />
            Record {formatINR(row.payment?.remainingAmount ?? "0")}
          </Button>
        ) : null}
        <Button onClick={() => onToggleExpanded(row.id)} size="sm" type="button" variant="outline">
          {expanded ? "Hide details" : "Details"}
        </Button>
      </div>

      {expanded ? <PrepDetails date={date} row={row} /> : null}
    </article>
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
        <Button aria-label="Change status" disabled={pendingKey !== null} size="icon" type="button" variant="outline">
          {pendingKey?.startsWith(`${row.id}-`) ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <MoreHorizontal aria-hidden="true" className="size-4" />}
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

function PrepDetails({ date, row }: { date: string; row: PrepBoardRow }) {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="grid gap-2 text-sm font-semibold text-muted-foreground">
        <div className="flex items-center gap-2">
          <CalendarDays aria-hidden="true" className="size-4" />
          <span>{date}</span>
        </div>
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
        <div className="flex items-center gap-2">
          <Truck aria-hidden="true" className="size-4" />
          <span>
            {fulfillmentModeLabel(row.fulfillmentMode)} - {row.slotName ?? "No slot"}
          </span>
        </div>
      </div>

      {row.description ? <p className="text-sm leading-6 text-muted-foreground">{row.description}</p> : null}

      {row.payment ? (
        <div className="grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-2">
          <DetailTile label="Total" value={formatINR(row.payment.totalAmount)} />
          <DetailTile label="Remaining" value={formatINR(row.payment.remainingAmount)} />
          <DetailTile label="Allocated" value={formatINR(row.payment.allocatedAmount)} />
          <DetailTile label="Successful" value={formatINR(row.payment.successfulAmount)} />
          {row.payment.quickPayDisabledReason ? (
            <p className="text-xs font-semibold text-muted-foreground sm:col-span-2">
              {row.payment.quickPayDisabledReason}
            </p>
          ) : null}
        </div>
      ) : null}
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
