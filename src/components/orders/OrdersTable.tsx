"use client";

import { ChevronLeft, ChevronRight, Download, ListFilter, Loader2, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { deleteOrder } from "@/actions/order.actions";
import { OrdersFilters } from "@/components/orders/OrdersFilters";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Drawer, DrawerBody, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import useIsDesktop from "@/hooks/useIsDesktop";
import type { OrderListFilters, OrderListMetrics, OrderListRow, OrderSlotOption } from "@/lib/orders/order-data";
import { fulfillmentModeLabel, orderPaymentStatusLabel, orderStatusLabel, type OrderPaymentStatus, type OrderStatus } from "@/lib/orders/order-options";
import { cn, formatDate, formatINR } from "@/lib/utils";

type OrdersTableProps = {
  filters: OrderListFilters;
  metrics: OrderListMetrics;
  orders: OrderListRow[];
  pageCount: number;
  slots: OrderSlotOption[];
  total: number;
  visibleColumns: OrderColumnKey[];
};

export type OrderColumnKey = "order" | "customer" | "items" | "total" | "status" | "paymentStatus" | "fulfillment" | "scheduled";

export const orderColumns: { key: OrderColumnKey; label: string; className?: string }[] = [
  { key: "order", label: "Order", className: "min-w-28" },
  { key: "customer", label: "Customer", className: "min-w-36" },
  { key: "items", label: "Items", className: "min-w-48" },
  { key: "total", label: "Amount", className: "min-w-24" },
  { key: "status", label: "Status", className: "min-w-28" },
  { key: "paymentStatus", label: "Payment", className: "min-w-24" },
  { key: "fulfillment", label: "Fulfillment", className: "min-w-26" },
  { key: "scheduled", label: "Scheduled", className: "min-w-32" },
];
const pageSizeOptions = [{ label: "10 / page", value: "10" }, { label: "25 / page", value: "25" }, { label: "50 / page", value: "50" }];

function statusVariant(status: OrderStatus): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "delivered" || status === "ready") return "success";
  if (status === "cancelled") return "destructive";
  if (status === "draft" || status === "in_prep" || status === "out_for_delivery") return "warning";
  return "muted";
}

function paymentVariant(status: OrderPaymentStatus): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "paid") return "success";
  if (status === "partial") return "warning";
  if (status === "refunded") return "muted";
  return "destructive";
}

function CellContent({ column, order }: { column: OrderColumnKey; order: OrderListRow }) {
  switch (column) {
    case "order": return <span className="font-bold text-foreground">{order.orderNumber}</span>;
    case "customer": return <div><p className="font-bold text-foreground">{order.customerName}</p><p className="mt-0.5 text-[11px] font-medium text-muted-foreground">{order.customerPhone}</p></div>;
    case "items": return <p className="max-w-56 truncate text-xs font-medium text-muted-foreground">{order.itemsSummary}</p>;
    case "total": return <span className="font-bold text-foreground">{formatINR(order.totalAmount)}</span>;
    case "status": return <Badge className="min-h-5 px-2 text-[10px]" variant={statusVariant(order.status)}>{orderStatusLabel(order.status)}</Badge>;
    case "paymentStatus": return <Badge className="min-h-5 px-2 text-[10px]" variant={paymentVariant(order.paymentStatus)}>{orderPaymentStatusLabel(order.paymentStatus)}</Badge>;
    case "fulfillment": return <Badge className="min-h-5 bg-cyan-50 px-2 text-[10px] text-cyan-700 ring-cyan-100">{fulfillmentModeLabel(order.fulfillmentMode)}</Badge>;
    case "scheduled": return <div><p className="text-xs font-semibold text-foreground">{formatDate(order.scheduledDate)}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{order.requestedTime ?? order.slotName ?? "—"}</p></div>;
  }
}

function metricValue(value: string) {
  const amount = Number(value);
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}k`;
  return formatINR(value);
}

function queryWith(filters: OrderListFilters, patch: Record<string, string | null | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key !== "page" && value && value !== "all") params.set(key, String(value));
  }
  params.set("page", "1");
  for (const [key, value] of Object.entries(patch)) {
    if (!value || value === "all") params.delete(key); else params.set(key, value);
  }
  return params;
}

export function OrderExportButton({ filters }: { filters: OrderListFilters }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(filters.createdFrom);
  const [to, setTo] = useState(filters.createdTo);

  function startExport() {
    if (!from || !to) {
      toast.error("Choose a start and end date to export orders.");
      return;
    }
    const params = queryWith(filters, { createdFrom: from, createdTo: to });
    window.location.assign(`/api/orders/export?${params.toString()}`);
    setOpen(false);
  }

  return <>
    <Button onClick={() => setOpen(true)} size="sm" type="button" variant="outline"><Download aria-hidden="true" className="size-3.5" />Export</Button>
    <AlertDialog onOpenChange={setOpen} open={open}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader><AlertDialogTitle>Export orders</AlertDialogTitle><AlertDialogDescription>Choose a date range. Your active optional filters will be included.</AlertDialogDescription></AlertDialogHeader>
        <div className="py-2"><DateRangePicker onChange={(range) => { setFrom(range.from); setTo(range.to); }} value={{ from, to }} /></div>
        <AlertDialogFooter><Button onClick={() => setOpen(false)} type="button" variant="outline">Cancel</Button><Button onClick={startExport} type="button"><Download aria-hidden="true" className="size-4" />Download</Button></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}

export function OrdersTable({ filters, metrics, orders, pageCount, slots, total, visibleColumns }: OrdersTableProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [deleteTarget, setDeleteTarget] = useState<OrderListRow | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [search, setSearch] = useState(filters.q);
  const firstRow = total === 0 ? 0 : (filters.page - 1) * filters.pageSize + 1;
  const lastRow = Math.min(total, filters.page * filters.pageSize);

  function updateRoute(patch: Record<string, string | null | undefined>) {
    router.push(`/orders?${queryWith(filters, patch).toString()}`, { scroll: false });
  }

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    updateRoute({ q: search });
  }

  function clearQuickFilters() {
    updateRoute({ createdFrom: null, createdTo: null, paymentStatus: null, status: null });
  }

  function toggleToday() {
    const today = new Date().toISOString().slice(0, 10);
    const isActive = filters.createdFrom === today && filters.createdTo === today;
    updateRoute({ createdFrom: isActive ? null : today, createdTo: isActive ? null : today });
  }

  function toggleUnpaid() {
    updateRoute({ paymentStatus: filters.paymentStatus === "unpaid" ? null : "unpaid" });
  }

  function toggleReady() {
    updateRoute({ status: filters.status === "ready" ? null : "ready" });
  }

  async function submitDelete() {
    if (!deleteTarget) return;
    setPendingDelete(true);
    try { await deleteOrder(deleteTarget.id); router.refresh(); setDeleteTarget(null); toast.success("Order deleted."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Something went wrong."); }
    finally { setPendingDelete(false); }
  }

  const activeColumns = useMemo(() => orderColumns.filter((column) => visibleColumns.includes(column.key)), [visibleColumns]);

  return <>
    <div className="grid min-w-0 gap-3 md:gap-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-2 md:max-w-sm">
        <div className="rounded-lg border border-border bg-card px-3 py-3"><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Due today</p><p className="mt-1 text-xl font-bold">{metrics.dueToday}</p></div>
        <div className="rounded-lg border border-border bg-card px-3 py-3"><p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Unpaid value</p><p className="mt-1 text-xl font-bold">{metricValue(metrics.unpaidValue)}</p></div>
      </div>

      <div className="rounded-xl border border-border bg-card md:rounded-lg">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <p className="shrink-0 text-xs font-semibold text-muted-foreground">{total === 0 ? "No orders found" : `Showing ${firstRow}-${lastRow} of ${total} orders`}</p>
          <div className="flex max-w-full gap-1 overflow-x-auto">
            <Button className={cn("min-h-8 shrink-0 rounded-full px-3 text-xs", filters.status === "all" && filters.paymentStatus === "all" && !filters.createdFrom && !filters.createdTo && "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100")} onClick={clearQuickFilters} size="sm" type="button" variant="outline">All</Button>
            <Button className={cn("min-h-8 shrink-0 rounded-full px-3 text-xs", filters.createdFrom === new Date().toISOString().slice(0, 10) && filters.createdTo === new Date().toISOString().slice(0, 10) && "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100")} onClick={toggleToday} size="sm" type="button" variant="outline">Today</Button>
            <Button className={cn("min-h-8 shrink-0 rounded-full px-3 text-xs", filters.paymentStatus === "unpaid" && "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100")} onClick={toggleUnpaid} size="sm" type="button" variant="outline">Unpaid</Button>
            <Button className={cn("min-h-8 shrink-0 rounded-full px-3 text-xs", filters.status === "ready" && "bg-teal-50 text-primary ring-1 ring-teal-200 hover:bg-teal-100")} onClick={toggleReady} size="sm" type="button" variant="outline">Ready</Button>
          </div>
          <form className="relative min-w-36 flex-1 md:ml-auto md:max-w-xs" onSubmit={submitSearch}><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><input className="min-h-9 w-full rounded-lg border border-border bg-background pl-8 pr-3 text-xs font-medium outline-none focus:border-primary" onChange={(event) => setSearch(event.target.value)} placeholder="Search orders" value={search} /></form>
          <div className="hidden w-32 md:block"><Combobox onValueChange={(pageSize) => updateRoute({ pageSize })} options={pageSizeOptions.map((option) => ({ ...option, label: `${option.label}` }))} value={String(filters.pageSize)} /></div>
          <Button className="md:hidden" onClick={() => setFilterDrawerOpen(true)} size="sm" type="button" variant="outline"><ListFilter aria-hidden="true" className="size-3.5" />Filters</Button>
        </div>

        {orders.length === 0 ? <Empty><EmptyTitle>No orders match these filters</EmptyTitle></Empty> : <>
          <div className="hidden md:block"><Table className="min-w-max"><TableHeader><TableRow className="hover:bg-transparent">{activeColumns.map((column) => <TableHead className={column.className} key={column.key}>{column.label}</TableHead>)}<TableHead className="w-12 text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{orders.map((order) => <TableRow className="cursor-pointer" key={order.id} onClick={() => router.push(`/orders/${order.id}`)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") router.push(`/orders/${order.id}`); }} role="link" tabIndex={0}>{activeColumns.map((column) => <TableCell className={column.className} key={column.key}><CellContent column={column.key} order={order} /></TableCell>)}<TableCell><Button aria-label={`Delete ${order.orderNumber}`} className="ml-auto size-8" onClick={(event) => { event.stopPropagation(); setDeleteTarget(order); }} size="icon" type="button" variant="ghost"><Trash2 aria-hidden="true" className="size-3.5 text-destructive" /></Button></TableCell></TableRow>)}</TableBody></Table></div>
          <div className="divide-y divide-border md:hidden">{orders.map((order) => <button className="grid w-full gap-2 p-3 text-left transition-colors hover:bg-muted/60" key={order.id} onClick={() => router.push(`/orders/${order.id}`)} type="button"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold">{order.orderNumber}</p><p className="text-xs font-bold text-muted-foreground">{order.customerName}</p></div><div className="text-right"><p className="text-sm font-bold">{formatINR(order.totalAmount)}</p><p className="text-[11px] font-medium text-muted-foreground">{formatDate(order.scheduledDate)}{order.requestedTime ? `, ${order.requestedTime}` : ""}</p></div></div><p className="truncate text-xs font-medium text-muted-foreground">{order.itemsSummary}</p><div className="flex items-center justify-between gap-2"><div className="flex gap-1"><Badge className="min-h-5 px-2 text-[10px]" variant={statusVariant(order.status)}>{orderStatusLabel(order.status)}</Badge><Badge className="min-h-5 px-2 text-[10px]" variant={paymentVariant(order.paymentStatus)}>{orderPaymentStatusLabel(order.paymentStatus)}</Badge></div><span className="text-xs font-bold text-primary">{fulfillmentModeLabel(order.fulfillmentMode)} <span aria-hidden="true">›</span></span></div></button>)}</div>
        </>}
        <div className="flex items-center justify-between gap-3 border-t border-border px-3 py-2.5 text-xs"><span className="text-muted-foreground">Page {filters.page} of {pageCount}</span><div className="grid grid-cols-2 gap-2 sm:flex"><Button disabled={filters.page <= 1} onClick={() => updateRoute({ page: String(filters.page - 1) })} size="sm" type="button" variant="outline"><ChevronLeft aria-hidden="true" className="size-3.5" />Previous</Button><Button disabled={filters.page >= pageCount} onClick={() => updateRoute({ page: String(filters.page + 1) })} size="sm" type="button" variant="outline">Next<ChevronRight aria-hidden="true" className="size-3.5" /></Button></div></div>
      </div>
    </div>

    <Drawer direction={isDesktop ? "right" : "bottom"} onOpenChange={setFilterDrawerOpen} open={filterDrawerOpen}><DrawerContent className="h-[85dvh] md:hidden"><DrawerHeader><DrawerTitle>Filters</DrawerTitle><DrawerDescription>Results update as you filter.</DrawerDescription></DrawerHeader><DrawerBody className="p-0"><OrdersFilters filters={filters} key={JSON.stringify(filters)} slots={slots} /></DrawerBody></DrawerContent></Drawer>
    <AlertDialog onOpenChange={(open) => { if (!open && !pendingDelete) setDeleteTarget(null); }} open={deleteTarget !== null}><AlertDialogContent className="border-destructive-border"><AlertDialogHeader><AlertDialogTitle className="text-destructive">Delete order</AlertDialogTitle><AlertDialogDescription>This will remove {deleteTarget?.orderNumber ?? "this order"} for {deleteTarget?.customerName ?? "this customer"}.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><Button disabled={pendingDelete} onClick={() => setDeleteTarget(null)} type="button" variant="outline">Cancel</Button><Button disabled={pendingDelete} onClick={() => void submitDelete()} type="button" variant="destructive">{pendingDelete ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}Delete</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
