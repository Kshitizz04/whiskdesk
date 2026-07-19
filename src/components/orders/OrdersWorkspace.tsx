"use client";

import { Columns3, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { OrdersFilters } from "@/components/orders/OrdersFilters";
import { OrderExportButton, orderColumns, OrdersTable, type OrderColumnKey } from "@/components/orders/OrdersTable";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { OrderListFilters, OrderListMetrics, OrderListRow, OrderSlotOption } from "@/lib/orders/order-data";

type OrdersWorkspaceProps = {
  filters: OrderListFilters;
  metrics: OrderListMetrics;
  orders: OrderListRow[];
  pageCount: number;
  slots: OrderSlotOption[];
  total: number;
};

export function OrdersWorkspace({ filters, metrics, orders, pageCount, slots, total }: OrdersWorkspaceProps) {
  const router = useRouter();
  const [visibleColumns, setVisibleColumns] = useState<OrderColumnKey[]>(orderColumns.map((column) => column.key));

  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Orders</h1>
          <p className="mt-1 text-xs font-medium text-muted-foreground md:text-sm">Track every customer order, payment state, slot, and fulfillment status from one searchable table.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <OrderExportButton filters={filters} />
          <Popover>
            <PopoverTrigger asChild><Button className="hidden md:inline-flex" size="sm" type="button" variant="outline"><Columns3 aria-hidden="true" className="size-3.5" />Columns</Button></PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-2"><p className="px-2 py-1 text-sm font-bold">Visible columns</p>{orderColumns.map((column) => <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-muted" key={column.key}><Checkbox checked={visibleColumns.includes(column.key)} onCheckedChange={(checked) => setVisibleColumns((current) => checked ? [...current, column.key] : current.length === 1 ? current : current.filter((key) => key !== column.key))} /><span>{column.label}</span></label>)}</PopoverContent>
          </Popover>
          <Button onClick={() => router.push("/orders/new")} size="sm" type="button"><Plus aria-hidden="true" className="size-3.5" /><span className="hidden sm:inline">Add order</span><span className="sm:hidden">New</span></Button>
        </div>
      </header>

      <div className="grid min-w-0 gap-5 md:grid-cols-[17rem_minmax(0,1fr)] md:items-start">
        <aside className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] self-start overflow-y-auto rounded-xl border border-border bg-card md:block">
          <OrdersFilters filters={filters} key={JSON.stringify(filters)} slots={slots} />
        </aside>
        <OrdersTable filters={filters} metrics={metrics} orders={orders} pageCount={pageCount} slots={slots} total={total} visibleColumns={visibleColumns} />
      </div>
    </>
  );
}
