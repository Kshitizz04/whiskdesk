"use client";
/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Search,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PaymentsFilters } from "@/components/payments/PaymentsFilters";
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
  PaymentCustomerOption,
  PaymentListFilters,
  PaymentListMetrics,
  PaymentListRow,
} from "@/lib/payments/payment-data";
import {
  paymentMethodLabel,
  paymentStatusLabel,
  type PaymentStatus,
} from "@/lib/payments/payment-options";
import { cn, formatDate, formatINR } from "@/lib/utils";
type Props = {
  customers: PaymentCustomerOption[];
  filters: PaymentListFilters;
  metrics: PaymentListMetrics;
  pageCount: number;
  payments: PaymentListRow[];
  total: number;
  visibleColumns: PaymentColumnKey[];
};
export type PaymentColumnKey =
  | "customer"
  | "amount"
  | "status"
  | "method"
  | "appliedTo"
  | "paidAt"
  | "createdAt"
  | "provider";
export const paymentColumns: {
  key: PaymentColumnKey;
  label: string;
  className?: string;
}[] = [
  { key: "customer", label: "Customer", className: "min-w-36" },
  { key: "amount", label: "Amount", className: "min-w-24" },
  { key: "status", label: "Status", className: "min-w-24" },
  { key: "method", label: "Method", className: "min-w-20" },
  { key: "appliedTo", label: "Applied to", className: "min-w-40" },
  { key: "paidAt", label: "Paid at", className: "min-w-24" },
  { key: "createdAt", label: "Created", className: "min-w-24" },
  { key: "provider", label: "Provider / ref", className: "min-w-28" },
];
const density = [
  { label: "10 / page", value: "10" },
  { label: "25 / page", value: "25" },
  { label: "50 / page", value: "50" },
];
function statusVariant(
  status: PaymentStatus,
): React.ComponentProps<typeof Badge>["variant"] {
  return status === "successful"
    ? "success"
    : status === "pending"
      ? "warning"
      : "destructive";
}
function stateVariant(
  status: PaymentListRow["allocationState"],
): React.ComponentProps<typeof Badge>["variant"] {
  return status === "paid"
    ? "success"
    : status === "partial"
      ? "warning"
      : status === "unpaid"
        ? "destructive"
        : "muted";
}
function queryWith(
  filters: PaymentListFilters,
  patch: Record<string, string | null | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (key !== "page" && value && value !== "all")
      params.set(key, String(value));
  params.set("page", "1");
  for (const [key, value] of Object.entries(patch)) {
    if (!value || value === "all") params.delete(key);
    else params.set(key, value);
  }
  return params;
}
function Cell({
  column,
  payment,
}: {
  column: PaymentColumnKey;
  payment: PaymentListRow;
}) {
  switch (column) {
    case "customer":
      return (
        <div>
          <p className="font-bold">{payment.customerName}</p>
          <p className="text-[11px] text-muted-foreground">
            {payment.customerPhone}
          </p>
        </div>
      );
    case "amount":
      return <p className="font-bold">{formatINR(payment.amount)}</p>;
    case "status":
      return (
        <Badge
          className="min-h-5 px-2 text-[10px]"
          variant={statusVariant(payment.status)}
        >
          {paymentStatusLabel(payment.status)}
        </Badge>
      );
    case "method":
      return (
        <span className="text-xs font-semibold">
          {paymentMethodLabel(payment.method)}
        </span>
      );
    case "appliedTo":
      return payment.allocationLabel ? (
        <div>
          <p className="text-xs font-bold">{payment.allocationLabel}</p>
          <Badge
            className="mt-1 min-h-5 px-2 text-[10px]"
            variant={stateVariant(payment.allocationState)}
          >
            {payment.allocationState ?? "Unallocated"}
          </Badge>
        </div>
      ) : (
        <div>
          <p className="text-xs font-bold">Unallocated</p>
          <p className="text-[11px] text-muted-foreground">Needs review</p>
        </div>
      );
    case "paidAt":
      return (
        <span className="text-xs">
          {payment.paidAt ? formatDate(payment.paidAt) : "—"}
        </span>
      );
    case "createdAt":
      return <span className="text-xs">{formatDate(payment.createdAt)}</span>;
    case "provider":
      return (
        <span className="text-xs">
          {payment.upiRef ??
            payment.providerPaymentId ??
            payment.provider ??
            "—"}
        </span>
      );
  }
}
export function PaymentExportButton({
  filters,
}: {
  filters: PaymentListFilters;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(filters.createdFrom);
  const [to, setTo] = useState(filters.createdTo);
  function download() {
    if (!from || !to) {
      toast.error("Choose a start and end date to export payments.");
      return;
    }
    window.location.assign(
      `/api/payments/export?${queryWith(filters, { createdFrom: from, createdTo: to })}`,
    );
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
        <Download className="size-3.5" />
        Export
      </Button>
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Export payments</AlertDialogTitle>
            <AlertDialogDescription>
              Choose a date range. Optional filters will be included.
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
            <Button onClick={download} type="button">
              <Download className="size-4" />
              Download
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
export function PaymentsTable({
  customers,
  filters,
  metrics,
  pageCount,
  payments,
  total,
  visibleColumns,
}: Props) {
  const router = useRouter();
  const desktop = useIsDesktop();
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(filters.q);
  const columns = useMemo(
    () =>
      paymentColumns.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns],
  );
  const first = total ? (filters.page - 1) * filters.pageSize + 1 : 0;
  const last = Math.min(total, filters.page * filters.pageSize);
  const update = (patch: Record<string, string | null | undefined>) =>
    router.push(`/payments?${queryWith(filters, patch)}`, { scroll: false });
  return (
    <>
      <div className="grid min-w-0 gap-3 md:gap-4">
        <div className="grid grid-cols-2 gap-2 md:max-w-sm">
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Collected this month
            </p>
            <p className="mt-1 text-xl font-bold">
              {formatINR(metrics.collectedThisMonth)}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Pending amount
            </p>
            <p className="mt-1 text-xl font-bold">
              {formatINR(metrics.pendingAmount)}
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card md:rounded-lg">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <p className="shrink-0 text-xs font-semibold text-muted-foreground">
              {total
                ? `Showing ${first}-${last} of ${total} payments`
                : "No payments found"}
            </p>
            <div className="flex gap-1 overflow-x-auto">
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.status === "all" &&
                    !filters.method &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200",
                )}
                onClick={() => update({ status: null, method: null })}
                size="sm"
                type="button"
                variant="outline"
              >
                All
              </Button>
              {(["successful", "pending", "refunded"] as PaymentStatus[]).map(
                (status) => (
                  <Button
                    className={cn(
                      "min-h-8 shrink-0 rounded-full px-3 text-xs",
                      filters.status === status &&
                        "bg-teal-50 text-primary ring-1 ring-teal-200",
                    )}
                    key={status}
                    onClick={() =>
                      update({
                        status: filters.status === status ? null : status,
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {paymentStatusLabel(status)}
                  </Button>
                ),
              )}
            </div>
            <form
              className="relative min-w-36 flex-1 md:ml-auto md:max-w-xs"
              onSubmit={(event) => {
                event.preventDefault();
                update({ q: search });
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                className="min-h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs font-medium outline-none focus:border-primary"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search payments"
                value={search}
              />
            </form>
            <div className="hidden w-32 md:block">
              <Combobox
                onValueChange={(pageSize) => update({ pageSize })}
                options={density}
                value={String(filters.pageSize)}
              />
            </div>
            <Button
              className="md:hidden"
              onClick={() => setDrawer(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <ListFilter className="size-3.5" />
              Filters
            </Button>
          </div>
          {payments.length === 0 ? (
            <Empty>
              <EmptyTitle>No payments match these filters</EmptyTitle>
            </Empty>
          ) : (
            <>
              <div className="hidden md:block">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      {columns.map((column) => (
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
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((payment) => (
                      <tr
                        className="cursor-pointer border-b border-border hover:bg-muted/60"
                        key={payment.id}
                        onClick={() => router.push(`/payments/${payment.id}`)}
                      >
                        {columns.map((column) => (
                          <td className="px-3 py-3" key={column.key}>
                            <Cell column={column.key} payment={payment} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-border md:hidden">
                {payments.map((payment) => (
                  <button
                    className="grid w-full gap-2 p-3 text-left"
                    key={payment.id}
                    onClick={() => router.push(`/payments/${payment.id}`)}
                    type="button"
                  >
                    <div className="flex justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">
                          {payment.customerName}
                        </p>
                        <p className="text-xs font-bold text-muted-foreground">
                          {paymentMethodLabel(payment.method)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {formatINR(payment.amount)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {payment.paidAt
                            ? formatDate(payment.paidAt)
                            : formatDate(payment.createdAt)}
                        </p>
                      </div>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {payment.allocationLabel
                        ? `${payment.allocationLabel} · Allocation`
                        : "Unallocated · Needs review"}
                    </p>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        <Badge
                          className="min-h-5 px-2 text-[10px]"
                          variant={statusVariant(payment.status)}
                        >
                          {paymentStatusLabel(payment.status)}
                        </Badge>
                        <Badge
                          className="min-h-5 px-2 text-[10px]"
                          variant={stateVariant(payment.allocationState)}
                        >
                          {payment.allocationState ?? "Unpaid"}
                        </Badge>
                      </div>
                      <span className="text-xs font-bold text-primary">
                        View ›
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
            <div className="flex gap-2">
              <Button
                disabled={filters.page <= 1}
                onClick={() => update({ page: String(filters.page - 1) })}
                size="sm"
                type="button"
                variant="outline"
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Button>
              <Button
                disabled={filters.page >= pageCount}
                onClick={() => update({ page: String(filters.page + 1) })}
                size="sm"
                type="button"
                variant="outline"
              >
                Next
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      <Drawer
        direction={desktop ? "right" : "bottom"}
        onOpenChange={setDrawer}
        open={drawer}
      >
        <DrawerContent className="h-[85dvh] md:hidden">
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Results update as you filter.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="p-0">
            <PaymentsFilters filters={filters} key={JSON.stringify(filters)} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
