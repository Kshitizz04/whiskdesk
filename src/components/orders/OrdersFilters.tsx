"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { AmountRangePicker } from "@/components/ui/amount-range-picker";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { OrderListFilters, OrderSlotOption } from "@/lib/orders/order-data";
import {
  fulfillmentModeOptions,
  orderPaymentStatusOptions,
  orderSourceOptions,
  orderStatusOptions,
  type FulfillmentMode,
  type OrderPaymentStatus,
  type OrderSource,
  type OrderStatus,
} from "@/lib/orders/order-options";
import { cn } from "@/lib/utils";

type OrdersFiltersProps = {
  className?: string;
  filters: OrderListFilters;
  slots: OrderSlotOption[];
};

type FilterState = Omit<OrderListFilters, "page" | "pageSize">;

const allSourceOptions: ComboboxOption[] = [{ label: "All sources", value: "all" }, ...orderSourceOptions];
const allFulfillmentOptions: ComboboxOption[] = [{ label: "All fulfillment", value: "all" }, ...fulfillmentModeOptions];
const allStatusOptions: ComboboxOption[] = [{ label: "All statuses", value: "all" }, ...orderStatusOptions];
const allPaymentStatusOptions: ComboboxOption[] = [{ label: "All payment statuses", value: "all" }, ...orderPaymentStatusOptions];

function stateFromFilters(filters: OrderListFilters): FilterState {
  return {
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    fulfillmentMode: filters.fulfillmentMode,
    maxAmount: filters.maxAmount,
    minAmount: filters.minAmount,
    paymentStatus: filters.paymentStatus,
    q: filters.q,
    slotName: filters.slotName,
    source: filters.source,
    status: filters.status,
  };
}

function buildQuery(state: FilterState, pageSize: number) {
  const params = new URLSearchParams({ page: "1" });
  if (pageSize !== 10) params.set("pageSize", String(pageSize));

  for (const [key, value] of Object.entries(state)) {
    if (value && value !== "all") params.set(key, value);
  }

  return params.toString();
}

function inputClasses(className?: string) {
  return cn(
    "min-h-10 w-full rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-bold text-foreground">{children}</span>;
}

export function OrdersFilters({ className, filters, slots }: OrdersFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>(() => stateFromFilters(filters));
  const initialRender = useRef(true);
  const slotOptions = useMemo<ComboboxOption[]>(
    () => [{ label: "All slots", value: "all" }, ...slots.map((slot) => ({ label: slot.name, value: slot.name }))],
    [slots],
  );
  const hasFilters = Object.values(filterState).some((value) => value && value !== "all");

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    // A range is a single filter value. Keep the picker open after choosing
    // its first date so the user can select the end date before navigation.
    if (filterState.createdFrom && !filterState.createdTo) {
      return;
    }

    const timeout = window.setTimeout(() => {
      router.replace(`/orders?${buildQuery(filterState, filters.pageSize)}`, { scroll: false });
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [filterState, filters.pageSize, router]);

  function clearAll() {
    setFilterState({
      createdFrom: "",
      createdTo: "",
      fulfillmentMode: "all",
      maxAmount: "",
      minAmount: "",
      paymentStatus: "all",
      q: "",
      slotName: "all",
      source: "all",
      status: "all",
    });
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">Filters</h2>
            <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">Updates instantly</p>
          </div>
          <Button className="h-auto min-h-0 px-0 py-1 text-xs text-accent hover:bg-transparent hover:text-accent" disabled={!hasFilters} onClick={clearAll} type="button" variant="ghost">
            <X aria-hidden="true" className="size-3" />
            Clear all
          </Button>
        </div>

        <label className="grid gap-1.5">
          <FieldLabel>Customer or order</FieldLabel>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input className={inputClasses("pl-8")} onChange={(event) => setFilterState((state) => ({ ...state, q: event.target.value }))} placeholder="Name, phone or order no." value={filterState.q} />
          </div>
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Created date</FieldLabel>
          <DateRangePicker onChange={(value) => setFilterState((state) => ({ ...state, createdFrom: value.from, createdTo: value.to }))} value={{ from: filterState.createdFrom, to: filterState.createdTo }} />
        </label>

        <label className="grid gap-1.5"><FieldLabel>Source</FieldLabel><Combobox onValueChange={(source) => setFilterState((state) => ({ ...state, source: source as OrderSource | "all" }))} options={allSourceOptions} value={filterState.source} /></label>
        <label className="grid gap-1.5"><FieldLabel>Fulfillment</FieldLabel><Combobox onValueChange={(fulfillmentMode) => setFilterState((state) => ({ ...state, fulfillmentMode: fulfillmentMode as FulfillmentMode | "all" }))} options={allFulfillmentOptions} value={filterState.fulfillmentMode} /></label>
        <label className="grid gap-1.5"><FieldLabel>Order status</FieldLabel><Combobox onValueChange={(status) => setFilterState((state) => ({ ...state, status: status as OrderStatus | "all" }))} options={allStatusOptions} value={filterState.status} /></label>
        <label className="grid gap-1.5"><FieldLabel>Payment status</FieldLabel><Combobox onValueChange={(paymentStatus) => setFilterState((state) => ({ ...state, paymentStatus: paymentStatus as OrderPaymentStatus | "all" }))} options={allPaymentStatusOptions} value={filterState.paymentStatus} /></label>
        <label className="grid gap-1.5"><FieldLabel>Slot</FieldLabel><Combobox onValueChange={(slotName) => setFilterState((state) => ({ ...state, slotName }))} options={slotOptions} searchPlaceholder="Search slots..." value={filterState.slotName} /></label>
        <label className="grid gap-1.5"><FieldLabel>Total amount</FieldLabel><AmountRangePicker onChange={(value) => setFilterState((state) => ({ ...state, maxAmount: value.max, minAmount: value.min }))} value={{ max: filterState.maxAmount, min: filterState.minAmount }} /></label>
      </div>
    </div>
  );
}
