"use client";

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

import { CustomersFilters } from "@/components/customers/CustomersFilters";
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
  CustomerListFilters,
  CustomerListMetrics,
  CustomerListRow,
} from "@/lib/customers/customer-data";
import { cn, formatDate, formatINR } from "@/lib/utils";

type Props = {
  cityOptions: string[];
  customers: CustomerListRow[];
  filters: CustomerListFilters;
  metrics: CustomerListMetrics;
  pageCount: number;
  stateOptions: string[];
  tagOptions: string[];
  total: number;
  visibleColumns: CustomerColumnKey[];
};
export type CustomerColumnKey =
  | "customer"
  | "phone"
  | "tags"
  | "address"
  | "orders"
  | "totalSpent"
  | "lastOrder";
export const customerColumns: {
  key: CustomerColumnKey;
  label: string;
  className?: string;
}[] = [
  { key: "customer", label: "Customer", className: "min-w-40" },
  { key: "phone", label: "Phone", className: "min-w-32" },
  { key: "tags", label: "Tags", className: "min-w-28" },
  { key: "address", label: "Primary address", className: "min-w-52" },
  { key: "orders", label: "Orders", className: "min-w-20" },
  { key: "totalSpent", label: "Total spent", className: "min-w-28" },
  { key: "lastOrder", label: "Last order", className: "min-w-28" },
];
const density = [
  { label: "Density: 10 / page", value: "10" },
  { label: "Density: 25 / page", value: "25" },
  { label: "Density: 50 / page", value: "50" },
];
function paymentVariant(
  status: CustomerListRow["billingStatus"],
): React.ComponentProps<typeof Badge>["variant"] {
  return status === "paid"
    ? "success"
    : status === "partial"
      ? "warning"
      : status === "unpaid"
        ? "destructive"
        : "muted";
}
function paymentLabel(status: CustomerListRow["billingStatus"]) {
  return status
    ? status.slice(0, 1).toUpperCase() + status.slice(1)
    : "No orders";
}
function addressText(customer: CustomerListRow) {
  const address = customer.primaryAddress;
  return address
    ? [address.label, address.line1, address.city].filter(Boolean).join(" · ")
    : "No saved address";
}
function queryWith(
  filters: CustomerListFilters,
  patch: Record<string, string | null | undefined>,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key === "page" || key === "tags") continue;
    if (value && value !== "all") params.set(key, String(value));
  }
  if (filters.tags.length) params.set("tags", filters.tags.join(","));
  params.set("page", "1");
  for (const [key, value] of Object.entries(patch)) {
    if (!value || value === "all") params.delete(key);
    else params.set(key, value);
  }
  return params;
}
function Cell({
  column,
  customer,
}: {
  column: CustomerColumnKey;
  customer: CustomerListRow;
}) {
  switch (column) {
    case "customer":
      return <p className="font-bold text-foreground">{customer.name}</p>;
    case "phone":
      return <span className="text-xs font-semibold">{customer.phone}</span>;
    case "tags":
      return customer.tags.length ? (
        <div className="flex flex-wrap gap-1">
          {customer.tags.slice(0, 2).map((tag) => (
            <Badge
              className="min-h-5 px-2 text-[10px]"
              key={tag}
              variant="secondary"
            >
              {tag}
            </Badge>
          ))}
        </div>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      );
    case "address":
      return (
        <p className="max-w-56 truncate text-xs font-medium text-muted-foreground">
          {addressText(customer)}
        </p>
      );
    case "orders":
      return <span className="font-bold">{customer.orderCount}</span>;
    case "totalSpent":
      return (
        <span className="font-bold">{formatINR(customer.totalSpent)}</span>
      );
    case "lastOrder":
      return (
        <span className="text-xs font-medium">
          {customer.lastOrderAt ? formatDate(customer.lastOrderAt) : "—"}
        </span>
      );
  }
}

export function CustomerExportButton({
  filters,
}: {
  filters: CustomerListFilters;
}) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(filters.createdFrom);
  const [to, setTo] = useState(filters.createdTo);
  function exportCustomers() {
    if (!from || !to) {
      toast.error("Choose a start and end date to export customers.");
      return;
    }
    const params = queryWith(filters, { createdFrom: from, createdTo: to });
    window.location.assign(`/api/customers/export?${params.toString()}`);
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
            <AlertDialogTitle>Export customers</AlertDialogTitle>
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
            <Button onClick={exportCustomers} type="button">
              <Download className="size-4" />
              Download
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function CustomersTable({
  cityOptions,
  customers,
  filters,
  metrics,
  pageCount,
  stateOptions,
  tagOptions,
  total,
  visibleColumns,
}: Props) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState(filters.q);
  const activeColumns = useMemo(
    () =>
      customerColumns.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns],
  );
  const first = total ? (filters.page - 1) * filters.pageSize + 1 : 0;
  const last = Math.min(total, filters.page * filters.pageSize);
  const update = (patch: Record<string, string | null | undefined>) =>
    router.push(`/customers?${queryWith(filters, patch)}`, { scroll: false });
  const all = () =>
    update({ newThisMonth: null, owesPayment: null, tags: null });
  const vip = filters.tags.some((tag) => tag.toLowerCase() === "vip");
  return (
    <>
      <div className="grid min-w-0 gap-3 md:gap-4">
        <div className="grid grid-cols-2 gap-2 md:max-w-sm">
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              New this month
            </p>
            <p className="mt-1 text-xl font-bold">{metrics.newThisMonth}</p>
          </div>
          <div className="rounded-lg border border-border bg-card px-3 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              With unpaid dues
            </p>
            <p className="mt-1 text-xl font-bold">{metrics.unpaidCustomers}</p>
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card md:rounded-lg">
          <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
            <p className="shrink-0 text-xs font-semibold text-muted-foreground">
              {total
                ? `Showing ${first}-${last} of ${total} customers`
                : "No customers found"}
            </p>
            <div className="flex max-w-full gap-1 overflow-x-auto">
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  !filters.newThisMonth &&
                    !filters.owesPayment &&
                    !filters.tags.length &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={all}
                size="sm"
                type="button"
                variant="outline"
              >
                All
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.newThisMonth &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={() =>
                  update({ newThisMonth: filters.newThisMonth ? null : "true" })
                }
                size="sm"
                type="button"
                variant="outline"
              >
                New
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  vip &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={() => update({ tags: vip ? null : "VIP" })}
                size="sm"
                type="button"
                variant="outline"
              >
                VIP
              </Button>
              <Button
                className={cn(
                  "min-h-8 shrink-0 rounded-full px-3 text-xs",
                  filters.owesPayment &&
                    "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100",
                )}
                onClick={() =>
                  update({ owesPayment: filters.owesPayment ? null : "true" })
                }
                size="sm"
                type="button"
                variant="outline"
              >
                Owes payment
              </Button>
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
                placeholder="Search customers"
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
              onClick={() => setFilterOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <ListFilter className="size-3.5" />
              Filters
            </Button>
          </div>
          {(filters.city || filters.hasAddress) && (
            <div className="flex gap-1 border-b border-border px-3 py-2">
              {filters.city && (
                <Badge variant="secondary">{filters.city}</Badge>
              )}
              {filters.hasAddress && (
                <Badge variant="secondary">Has address</Badge>
              )}
            </div>
          )}
          {customers.length === 0 ? (
            <Empty>
              <EmptyTitle>No customers match these filters</EmptyTitle>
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
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr
                        className="cursor-pointer border-b border-border transition-colors hover:bg-muted/60"
                        key={customer.id}
                        onClick={() => router.push(`/customers/${customer.id}`)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ")
                            router.push(`/customers/${customer.id}`);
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
                            <Cell column={column.key} customer={customer} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y divide-border md:hidden">
                {customers.map((customer) => (
                  <button
                    className="grid w-full gap-2 p-3 text-left transition-colors hover:bg-muted/60"
                    key={customer.id}
                    onClick={() => router.push(`/customers/${customer.id}`)}
                    type="button"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">{customer.name}</p>
                        <p className="text-xs font-bold text-muted-foreground">
                          {customer.phone}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {formatINR(customer.totalSpent)}
                        </p>
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {customer.orderCount} orders
                        </p>
                      </div>
                    </div>
                    <p className="truncate text-xs font-medium text-muted-foreground">
                      {addressText(customer)}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        {customer.tags.slice(0, 1).map((tag) => (
                          <Badge
                            className="min-h-5 px-2 text-[10px]"
                            key={tag}
                            variant="secondary"
                          >
                            {tag}
                          </Badge>
                        ))}
                        <Badge
                          className="min-h-5 px-2 text-[10px]"
                          variant={paymentVariant(customer.billingStatus)}
                        >
                          {paymentLabel(customer.billingStatus)}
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
            <div className="grid grid-cols-2 gap-2 sm:flex">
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
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={setFilterOpen}
        open={filterOpen}
      >
        <DrawerContent className="h-[85dvh] md:hidden">
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Results update as you filter.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="p-0">
            <CustomersFilters
              cityOptions={cityOptions}
              filters={filters}
              key={JSON.stringify(filters)}
              stateOptions={stateOptions}
              tagOptions={tagOptions}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
