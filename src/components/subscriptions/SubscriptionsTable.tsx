"use client";

import {
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Loader2,
  Search,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useMemo, useState } from "react";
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
import { Combobox } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import useIsDesktop from "@/hooks/useIsDesktop";
import type {
  SubscriptionListFilters,
  SubscriptionListMetrics,
  SubscriptionListRow,
} from "@/lib/subscriptions/subscription-data";
import {
  subscriptionBillingCycleLabel,
  subscriptionStatusLabel,
  type SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { cn, formatDate, formatINR } from "@/lib/utils";

type SubscriptionsTableProps = {
  filters: SubscriptionListFilters;
  metrics: SubscriptionListMetrics;
  pageCount: number;
  subscriptions: SubscriptionListRow[];
  total: number;
  visibleColumns: SubscriptionColumnKey[];
};

export type SubscriptionColumnKey =
  | "subscription"
  | "customer"
  | "service"
  | "cycle"
  | "status"
  | "billing"
  | "nextService";

export const subscriptionColumns: {
  key: SubscriptionColumnKey;
  label: string;
  className?: string;
}[] = [
  { key: "subscription", label: "Subscription", className: "min-w-28" },
  { key: "customer", label: "Customer", className: "min-w-36" },
  { key: "service", label: "Service", className: "min-w-48" },
  { key: "cycle", label: "Cycle", className: "min-w-24" },
  { key: "status", label: "Status", className: "min-w-24" },
  { key: "billing", label: "Billing", className: "min-w-28" },
  { key: "nextService", label: "Next service", className: "min-w-32" },
];

const pageSizeOptions = [
  { label: "10 / page", value: "10" },
  { label: "25 / page", value: "25" },
  { label: "50 / page", value: "50" },
];

function statusVariant(
  status: SubscriptionStatus,
): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "active") return "success";
  if (status === "paused") return "warning";
  if (status === "cancelled") return "destructive";
  return "muted";
}

function billingVariant(
  status: SubscriptionListRow["billingStatus"],
): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "paid") return "success";
  if (status === "partial") return "warning";
  if (status === "unpaid") return "destructive";
  return "muted";
}

function billingLabel(status: SubscriptionListRow["billingStatus"]) {
  if (!status) return "No charge";
  return status.slice(0, 1).toUpperCase() + status.slice(1);
}

function CellContent({
  column,
  subscription,
}: {
  column: SubscriptionColumnKey;
  subscription: SubscriptionListRow;
}) {
  switch (column) {
    case "subscription":
      return (
        <span className="font-bold text-foreground">
          {subscription.subscriptionNumber}
        </span>
      );
    case "customer":
      return (
        <div>
          <p className="font-bold text-foreground">
            {subscription.customerName}
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            {subscription.customerPhone}
          </p>
        </div>
      );
    case "service":
      return (
        <p className="max-w-60 truncate text-xs font-medium text-muted-foreground">
          {subscription.serviceSummary ?? "No service configured"}
        </p>
      );
    case "cycle":
      return (
        <span className="text-xs font-semibold text-foreground">
          {subscriptionBillingCycleLabel(subscription.billingCycle)}
        </span>
      );
    case "status":
      return (
        <Badge
          className="min-h-5 px-2 text-[10px]"
          variant={statusVariant(subscription.status)}
        >
          {subscriptionStatusLabel(subscription.status)}
        </Badge>
      );
    case "billing":
      return (
        <div>
          <p className="font-bold text-foreground">
            {formatINR(subscription.totalAmount)}
          </p>
          <Badge
            className="mt-1 min-h-5 px-2 text-[10px]"
            variant={billingVariant(subscription.billingStatus)}
          >
            {billingLabel(subscription.billingStatus)}
          </Badge>
        </div>
      );
    case "nextService":
      return subscription.nextServiceDate ? (
        <div>
          <p className="text-xs font-semibold text-foreground">
            {formatDate(subscription.nextServiceDate)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {subscription.nextServiceSlot ?? "Scheduled"}
          </p>
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">
          No upcoming service
        </span>
      );
  }
}

function metricValue(value: string) {
  const amount = Number(value);
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`;
  return formatINR(value);
}

function queryWith(
  filters: SubscriptionListFilters,
  patch: Record<string, string | null | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (key !== "page" && value && value !== "all")
      params.set(key, String(value));
  params.set("page", "1");
  for (const [key, value] of Object.entries(patch))
    if (!value || value === "all") params.delete(key);
    else params.set(key, value);
  return params;
}

export function SubscriptionExportButton({
  filters,
}: {
  filters: SubscriptionListFilters;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(filters.createdFrom);
  const [to, setTo] = useState(filters.createdTo);

  function startExport() {
    if (!from || !to) {
      toast.error("Choose a start and end date to export subscriptions.");
      return;
    }
    const params = queryWith(filters, { createdFrom: from, createdTo: to });
    window.location.assign(`/api/subscriptions/export?${params.toString()}`);
    setOpen(false);
  }

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        <Download aria-hidden="true" className="size-3.5" />
        Export
      </Button>
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Export subscriptions</AlertDialogTitle>
            <AlertDialogDescription>
              Choose a date range. Your active optional filters will be
              included.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2">
            <DateRangePicker
              onChange={(range) => {
                setFrom(range.from);
                setTo(range.to);
              }}
              value={{ from, to }}
            />
          </div>
          <AlertDialogFooter>
            <Button
              onClick={() => setOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button onClick={startExport} type="button">
              <Download aria-hidden="true" className="size-4" />
              Download
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function SubscriptionsTable({
  filters,
  metrics,
  pageCount,
  subscriptions,
  total,
  visibleColumns,
}: SubscriptionsTableProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionListRow | null>(
    null,
  );
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [search, setSearch] = useState(filters.q);
  const firstRow = total === 0 ? 0 : (filters.page - 1) * filters.pageSize + 1;
  const lastRow = Math.min(total, filters.page * filters.pageSize);
  const activeColumns = useMemo(
    () =>
      subscriptionColumns.filter((column) =>
        visibleColumns.includes(column.key),
      ),
    [visibleColumns],
  );

  function updateRoute(patch: Record<string, string | null | undefined>) {
    router.push(`/subscriptions?${queryWith(filters, patch).toString()}`, {
      scroll: false,
    });
  }
  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    updateRoute({ q: search });
  }
  function clearQuickFilters() {
    updateRoute({ billingDue: null, status: null });
  }
  function toggleStatus(status: SubscriptionStatus) {
    updateRoute({ status: filters.status === status ? null : status });
  }
  function toggleBillingDue() {
    updateRoute({ billingDue: filters.billingDue ? null : "true" });
  }

  async function submitDelete() {
    if (!deleteTarget) return;
    setPendingDelete(true);
    try {
      await deleteSubscription(deleteTarget.id);
      router.refresh();
      setDeleteTarget(null);
      toast.success("Subscription deleted.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Something went wrong.",
      );
    } finally {
      setPendingDelete(false);
    }
  }

  return (
    <>
      <div className="grid min-w-0 gap-3 md:gap-4">
        <div className="grid grid-cols-2 gap-2 md:max-w-sm">
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Active subscriptions
            </p>
            <p className="mt-1 text-xl font-bold">
              {metrics.activeSubscriptions}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Billing due
            </p>
            <p className="mt-1 text-xl font-bold">
              {metricValue(metrics.billingDue)}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card md:rounded-lg">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <p className="shrink-0 text-xs font-semibold text-muted-foreground">
              {total === 0
                ? "No subscriptions found"
                : `Showing ${firstRow}-${lastRow} of ${total} subscriptions`}
            </p>
            <div className="flex max-w-full gap-1 overflow-x-auto">
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.status === "all" &&
                    !filters.billingDue &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={clearQuickFilters}
                size="sm"
                type="button"
                variant="outline"
              >
                All
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.status === "active" &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={() => toggleStatus("active")}
                size="sm"
                type="button"
                variant="outline"
              >
                Active
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.status === "paused" &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={() => toggleStatus("paused")}
                size="sm"
                type="button"
                variant="outline"
              >
                Paused
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.billingDue &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={toggleBillingDue}
                size="sm"
                type="button"
                variant="outline"
              >
                Billing due
              </Button>
            </div>
            <form
              className="relative min-w-36 flex-1 md:ml-auto md:max-w-xs"
              onSubmit={submitSearch}
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                className="min-h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs font-medium outline-none focus:border-primary"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search subscriptions"
                value={search}
              />
            </form>
            <div className="hidden w-32 md:block">
              <Combobox
                onValueChange={(pageSize) => updateRoute({ pageSize })}
                options={pageSizeOptions.map((option) => ({
                  ...option,
                  label: `Density: ${option.label}`,
                }))}
                value={String(filters.pageSize)}
              />
            </div>
            <Button
              className="md:hidden"
              onClick={() => setFilterDrawerOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <ListFilter aria-hidden="true" className="size-3.5" />
              Filters
            </Button>
          </div>
          {subscriptions.length === 0 ? (
            <Empty>
              <EmptyTitle>No subscriptions match these filters</EmptyTitle>
            </Empty>
          ) : (
            <>
              <div className="hidden md:block">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {activeColumns.map((column) => (
                        <th
                          className={cn(
                            "h-11 px-3 text-left text-xs font-bold uppercase text-muted-foreground",
                            column.className,
                          )}
                          key={column.key}
                        >
                          {column.label}
                        </th>
                      ))}
                      <th className="w-12 px-3 text-right text-xs font-bold uppercase text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((subscription) => (
                      <tr
                        className="cursor-pointer border-b border-border transition-colors hover:bg-muted/60"
                        key={subscription.id}
                        onClick={() =>
                          router.push(`/subscriptions/${subscription.id}`)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ")
                            router.push(`/subscriptions/${subscription.id}`);
                        }}
                        role="link"
                        tabIndex={0}
                      >
                        {activeColumns.map((column) => (
                          <td
                            className={cn(
                              "px-3 py-3 align-middle",
                              column.className,
                            )}
                            key={column.key}
                          >
                            <CellContent
                              column={column.key}
                              subscription={subscription}
                            />
                          </td>
                        ))}
                        <td className="px-3 py-3">
                          <Button
                            aria-label={`Delete ${subscription.subscriptionNumber}`}
                            className="ml-auto size-8"
                            onClick={(event) => {
                              event.stopPropagation();
                              setDeleteTarget(subscription);
                            }}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <Trash2
                              aria-hidden="true"
                              className="size-3.5 text-destructive"
                            />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-border md:hidden">
                {subscriptions.map((subscription) => (
                  <button
                    className="grid w-full gap-2 p-3 text-left transition-colors hover:bg-muted/60"
                    key={subscription.id}
                    onClick={() =>
                      router.push(`/subscriptions/${subscription.id}`)
                    }
                    type="button"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">
                          {subscription.subscriptionNumber}
                        </p>
                        <p className="text-xs font-bold text-muted-foreground">
                          {subscription.customerName}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {formatINR(subscription.totalAmount)}
                        </p>
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {subscriptionBillingCycleLabel(
                            subscription.billingCycle,
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="truncate text-xs font-medium text-muted-foreground">
                      {subscription.serviceSummary ?? "No service configured"}
                      {subscription.nextServiceDate
                        ? ` · ${formatDate(subscription.nextServiceDate)}${subscription.nextServiceSlot ? `, ${subscription.nextServiceSlot}` : ""}`
                        : ""}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        <Badge
                          className="min-h-5 px-2 text-[10px]"
                          variant={statusVariant(subscription.status)}
                        >
                          {subscriptionStatusLabel(subscription.status)}
                        </Badge>
                        <Badge
                          className="min-h-5 px-2 text-[10px]"
                          variant={billingVariant(subscription.billingStatus)}
                        >
                          {billingLabel(subscription.billingStatus)}
                        </Badge>
                      </div>
                      <span className="text-xs font-bold text-primary">
                        View <span aria-hidden="true">›</span>
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Page {filters.page} of {pageCount}
            </span>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button
                disabled={filters.page <= 1}
                onClick={() => updateRoute({ page: String(filters.page - 1) })}
                size="sm"
                type="button"
                variant="outline"
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                Previous
              </Button>
              <Button
                disabled={filters.page >= pageCount}
                onClick={() => updateRoute({ page: String(filters.page + 1) })}
                size="sm"
                type="button"
                variant="outline"
              >
                Next
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={setFilterDrawerOpen}
        open={filterDrawerOpen}
      >
        <DrawerContent className="h-[85dvh] md:hidden">
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Results update as you filter.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="p-0">
            <SubscriptionsFilters
              filters={filters}
              key={JSON.stringify(filters)}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !pendingDelete) setDeleteTarget(null);
        }}
        open={deleteTarget !== null}
      >
        <AlertDialogContent className="border-destructive-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">
              Delete subscription
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will remove{" "}
              {deleteTarget?.subscriptionNumber ?? "this subscription"} for{" "}
              {deleteTarget?.customerName ?? "this customer"}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              disabled={pendingDelete}
              onClick={() => setDeleteTarget(null)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={pendingDelete}
              onClick={() => void submitDelete()}
              type="button"
              variant="destructive"
            >
              {pendingDelete ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
