"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Eye,
  ListFilter,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type React from "react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { deleteSubscription } from "@/actions/subscription.actions";
import { SubscriptionsFilters } from "@/components/subscriptions/SubscriptionsFilters";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import useIsDesktop from "@/hooks/useIsDesktop";
import type { SubscriptionListFilters, SubscriptionListRow } from "@/lib/subscriptions/subscription-data";
import {
  subscriptionBillingCycleLabel,
  subscriptionPriceModeLabel,
  subscriptionServiceSourceLabel,
  subscriptionStatusLabel,
  type SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { formatDate, formatINR } from "@/lib/utils";

type SubscriptionsTableProps = {
  filters: SubscriptionListFilters;
  pageCount: number;
  subscriptions: SubscriptionListRow[];
  total: number;
};

type ColumnKey =
  | "subscription"
  | "customer"
  | "service"
  | "source"
  | "status"
  | "billing"
  | "startDate"
  | "createdAt"
  | "notes";

type ColumnDef = {
  key: ColumnKey;
  label: string;
  className?: string;
};

type ColumnPrefs = {
  desktop: ColumnKey[];
  mobile: ColumnKey[];
};

const storageKey = "whiskdesk.subscriptions.columns.v1";
const columns: ColumnDef[] = [
  { key: "subscription", label: "Subscription", className: "min-w-36" },
  { key: "customer", label: "Customer", className: "min-w-44" },
  { key: "service", label: "Service", className: "min-w-52" },
  { key: "source", label: "Source", className: "min-w-32" },
  { key: "status", label: "Status", className: "min-w-32" },
  { key: "billing", label: "Billing", className: "min-w-36" },
  { key: "startDate", label: "Start", className: "min-w-36" },
  { key: "createdAt", label: "Created", className: "min-w-32" },
  { key: "notes", label: "Notes", className: "min-w-56" },
];
const allColumnKeys = columns.map((column) => column.key);
const defaultColumnPrefs: ColumnPrefs = {
  desktop: allColumnKeys,
  mobile: ["subscription", "customer", "service", "status"],
};
const defaultColumnPrefsSnapshot = JSON.stringify(defaultColumnPrefs);
const columnPrefsChangeEvent = "whiskdesk:subscriptions-columns";
let hydrated = false;
const pageSizeOptions = [
  { label: "10 / page", value: "10" },
  { label: "25 / page", value: "25" },
  { label: "50 / page", value: "50" },
];

function validateColumns(value: unknown): ColumnKey[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const allowed = new Set(allColumnKeys);
  const parsed = value.filter((item): item is ColumnKey => typeof item === "string" && allowed.has(item as ColumnKey));
  const unique = Array.from(new Set(parsed));
  return unique.length > 0 ? unique : null;
}

function columnPrefsFromSnapshot(snapshot: string) {
  try {
    const parsed = JSON.parse(snapshot) as Partial<ColumnPrefs>;

    return {
      desktop: validateColumns(parsed.desktop) ?? defaultColumnPrefs.desktop,
      mobile: validateColumns(parsed.mobile) ?? defaultColumnPrefs.mobile,
    };
  } catch {
    return defaultColumnPrefs;
  }
}

function getColumnPrefsSnapshot() {
  if (typeof window === "undefined") {
    return defaultColumnPrefsSnapshot;
  }

  try {
    const stored = window.localStorage.getItem(storageKey);
    return stored ? JSON.stringify(columnPrefsFromSnapshot(stored)) : defaultColumnPrefsSnapshot;
  } catch {
    return defaultColumnPrefsSnapshot;
  }
}

function subscribeColumnPrefs(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(columnPrefsChangeEvent, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(columnPrefsChangeEvent, callback);
  };
}

function subscribeHydration(callback: () => void) {
  if (!hydrated) {
    hydrated = true;
    queueMicrotask(callback);
  }

  return () => undefined;
}

function statusVariant(status: SubscriptionStatus): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "active") {
    return "success";
  }

  if (status === "cancelled") {
    return "destructive";
  }

  if (status === "paused") {
    return "warning";
  }

  return "muted";
}

function TooltipIconButton({
  children,
  label,
  variant = "outline",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={label} size="icon" type="button" variant={variant} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function CellContent({ column, subscription }: { column: ColumnKey; subscription: SubscriptionListRow }) {
  if (column === "subscription") {
    return <span className="font-bold text-foreground">{subscription.subscriptionNumber}</span>;
  }

  if (column === "customer") {
    return (
      <div className="min-w-0">
        <p className="truncate font-bold text-foreground">{subscription.customerName}</p>
        <p className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">{subscription.customerPhone}</p>
      </div>
    );
  }

  if (column === "service") {
    return (
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground">{subscription.serviceSummary ?? "No service"}</p>
        {subscription.serviceCount > 0 ? (
          <p className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">
            {subscription.serviceCount} service{subscription.serviceCount === 1 ? "" : "s"}
          </p>
        ) : null}
      </div>
    );
  }

  if (column === "source") {
    return subscription.sourceSummary ? (
      <span className="font-semibold text-foreground">{sourceSummaryLabel(subscription.sourceSummary)}</span>
    ) : (
      <span className="text-muted-foreground">-</span>
    );
  }

  if (column === "status") {
    return <Badge variant={statusVariant(subscription.status)}>{subscriptionStatusLabel(subscription.status)}</Badge>;
  }

  if (column === "billing") {
    return (
      <div className="min-w-0">
        <p className="font-bold text-foreground">{formatINR(subscription.totalAmount)}</p>
        <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
          {subscriptionBillingCycleLabel(subscription.billingCycle)} - {subscriptionPriceModeLabel(subscription.priceMode)}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
          {subscription.scheduledServiceCount} service{subscription.scheduledServiceCount === 1 ? "" : "s"} at{" "}
          {formatINR(subscription.effectivePerServiceAmount)}
        </p>
      </div>
    );
  }

  if (column === "startDate") {
    return (
      <div className="min-w-0">
        <p className="font-semibold text-foreground">{formatDate(subscription.startDate)}</p>
        <p className="mt-0.5 text-xs font-semibold text-muted-foreground">Ends {formatDate(subscription.endDate)}</p>
      </div>
    );
  }

  if (column === "createdAt") {
    return <span className="font-semibold text-foreground">{formatDate(subscription.createdAt)}</span>;
  }

  return subscription.notes ? (
    <span className="line-clamp-2 text-sm font-medium text-muted-foreground">{subscription.notes}</span>
  ) : (
    <span className="text-muted-foreground">-</span>
  );
}

function sourceSummaryLabel(sourceSummary: string) {
  return sourceSummary
    .split(",")
    .map((source) => source.trim())
    .filter(Boolean)
    .map((source) => subscriptionServiceSourceLabel(source as "plan" | "product"))
    .join(", ");
}

export function SubscriptionsTable({ filters, pageCount, subscriptions, total }: SubscriptionsTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const isHydrated = useSyncExternalStore(subscribeHydration, () => hydrated, () => false);
  const columnPrefsSnapshot = useSyncExternalStore(
    subscribeColumnPrefs,
    getColumnPrefsSnapshot,
    () => defaultColumnPrefsSnapshot,
  );
  const columnPrefs = useMemo(() => columnPrefsFromSnapshot(columnPrefsSnapshot), [columnPrefsSnapshot]);
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionListRow | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const activeMode = isHydrated && isDesktop ? "desktop" : "mobile";
  const activeColumns = columnPrefs[activeMode];
  const orderedColumns = useMemo(
    () => [
      ...activeColumns.map((key) => columns.find((column) => column.key === key)).filter((column): column is ColumnDef => Boolean(column)),
      ...columns.filter((column) => !activeColumns.includes(column.key)),
    ],
    [activeColumns],
  );
  const visibleColumns = orderedColumns.filter((column) => activeColumns.includes(column.key));
  const firstRow = total === 0 ? 0 : (filters.page - 1) * filters.pageSize + 1;
  const lastRow = Math.min(total, filters.page * filters.pageSize);

  function updateColumnPrefs(nextColumns: ColumnKey[]) {
    const parsed = validateColumns(nextColumns) ?? defaultColumnPrefs[activeMode];
    const nextPrefs = { ...columnPrefs, [activeMode]: parsed };
    window.localStorage.setItem(storageKey, JSON.stringify(nextPrefs));
    window.dispatchEvent(new Event(columnPrefsChangeEvent));
  }

  function resetColumnsToDefault() {
    const nextPrefs = { ...columnPrefs, [activeMode]: defaultColumnPrefs[activeMode] };
    window.localStorage.setItem(storageKey, JSON.stringify(nextPrefs));
    window.dispatchEvent(new Event(columnPrefsChangeEvent));
  }

  function setQueryParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);

    if (key !== "page") {
      params.set("page", "1");
    }

    router.push(`/subscriptions?${params.toString()}`);
  }

  function toggleColumn(column: ColumnKey, checked: boolean) {
    if (checked) {
      updateColumnPrefs([...activeColumns, column]);
      return;
    }

    if (activeColumns.length === 1) {
      return;
    }

    updateColumnPrefs(activeColumns.filter((key) => key !== column));
  }

  function moveColumn(column: ColumnKey, direction: -1 | 1) {
    const index = activeColumns.indexOf(column);

    if (index < 0) {
      return;
    }

    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= activeColumns.length) {
      return;
    }

    const nextColumns = [...activeColumns];
    const [item] = nextColumns.splice(index, 1);
    nextColumns.splice(nextIndex, 0, item);
    updateColumnPrefs(nextColumns);
  }

  async function submitDelete() {
    if (!deleteTarget) {
      return;
    }

    setPendingDelete(true);

    try {
      await deleteSubscription(deleteTarget.id);
      router.refresh();
      setDeleteTarget(null);
      toast.success("Subscription deleted.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setPendingDelete(false);
    }
  }

  return (
    <TooltipProvider delayDuration={250}>
      <div className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-muted-foreground">
            {total === 0 ? "No subscriptions found" : `Showing ${firstRow}-${lastRow} of ${total}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="md:hidden" onClick={() => setFilterDrawerOpen(true)} type="button" variant="outline">
              <ListFilter aria-hidden="true" className="size-4" />
              Filters
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline">
                  <Columns3 aria-hidden="true" className="size-4" />
                  Columns
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-2">
                <div className="grid gap-1">
                  <div className="flex items-center justify-between gap-2 px-2 py-1">
                    <p className="text-sm font-bold text-foreground">
                      {activeMode === "desktop" ? "Desktop columns" : "Mobile columns"}
                    </p>
                    <Button onClick={resetColumnsToDefault} size="sm" type="button" variant="ghost">
                      <RotateCcw aria-hidden="true" className="size-4" />
                      Reset
                    </Button>
                  </div>
                  {orderedColumns.map((column) => {
                    const isVisible = activeColumns.includes(column.key);
                    const visibleIndex = activeColumns.indexOf(column.key);

                    return (
                      <div
                        className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 hover:bg-muted"
                        key={column.key}
                      >
                        <label className="flex min-w-0 cursor-pointer items-center gap-2">
                          <Checkbox
                            checked={isVisible}
                            onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                          />
                          <span className="truncate text-sm font-semibold text-foreground">{column.label}</span>
                        </label>
                        <div className="flex gap-1">
                          <Button
                            aria-label={`Move ${column.label} up`}
                            disabled={!isVisible || visibleIndex <= 0}
                            onClick={() => moveColumn(column.key, -1)}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowUp aria-hidden="true" className="size-4" />
                          </Button>
                          <Button
                            aria-label={`Move ${column.label} down`}
                            disabled={!isVisible || visibleIndex < 0 || visibleIndex >= activeColumns.length - 1}
                            onClick={() => moveColumn(column.key, 1)}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowDown aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
            <Button onClick={() => router.push("/subscriptions/new")} type="button">
              <Plus aria-hidden="true" className="size-4" />
              Add subscription
            </Button>
          </div>
        </div>

        {subscriptions.length === 0 ? (
          <Empty>
            <EmptyTitle>No subscriptions match these filters</EmptyTitle>
          </Empty>
        ) : (
          <div className="min-w-0 rounded-lg border border-border bg-card shadow-sm">
            <Table className="min-w-max">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {visibleColumns.map((column) => (
                    <TableHead className={column.className} key={column.key}>
                      {column.label}
                    </TableHead>
                  ))}
                  <TableHead className="sticky right-0 z-20 w-28 bg-card text-right shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.map((subscription) => (
                  <TableRow key={subscription.id}>
                    {visibleColumns.map((column) => (
                      <TableCell className={column.className} key={column.key}>
                        <CellContent column={column.key} subscription={subscription} />
                      </TableCell>
                    ))}
                    <TableCell className="sticky right-0 z-10 bg-card shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                      <div className="flex min-w-24 justify-end gap-1">
                        <TooltipIconButton label="View subscription" onClick={() => router.push(`/subscriptions/${subscription.id}`)}>
                          <Eye aria-hidden="true" className="size-4" />
                        </TooltipIconButton>
                        <TooltipIconButton
                          label="Delete subscription"
                          onClick={() => setDeleteTarget(subscription)}
                          variant="destructive-outline"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </TooltipIconButton>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-muted-foreground">
              Page {filters.page} of {pageCount}
            </p>
            <Combobox
              onValueChange={(pageSize) => setQueryParam("pageSize", pageSize)}
              options={pageSizeOptions}
              value={String(filters.pageSize)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              disabled={filters.page <= 1}
              onClick={() => setQueryParam("page", String(filters.page - 1))}
              type="button"
              variant="outline"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </Button>
            <Button
              disabled={filters.page >= pageCount}
              onClick={() => setQueryParam("page", String(filters.page + 1))}
              type="button"
              variant="outline"
            >
              Next
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <Drawer direction={isDesktop ? "right" : "bottom"} onOpenChange={setFilterDrawerOpen} open={filterDrawerOpen}>
        <DrawerContent className="h-[85dvh] md:hidden">
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Refine the subscriptions list.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="p-0">
            <SubscriptionsFilters filters={filters} onApplied={() => setFilterDrawerOpen(false)} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !pendingDelete) {
            setDeleteTarget(null);
          }
        }}
        open={deleteTarget !== null}
      >
        <AlertDialogContent className="border-destructive-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete subscription</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {deleteTarget?.subscriptionNumber ?? "this subscription"} for{" "}
              {deleteTarget?.customerName ?? "this customer"}. Linked services, logs, pauses, and unpaid charges will be removed by the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button disabled={pendingDelete} onClick={() => setDeleteTarget(null)} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={pendingDelete} onClick={() => void submitDelete()} type="button" variant="destructive">
              {pendingDelete ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
