"use client";

import { RotateCcw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";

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
  onApplied?: () => void;
  slots: OrderSlotOption[];
};

type FilterState = {
  createdFrom: string;
  createdTo: string;
  fulfillmentMode: FulfillmentMode | "all";
  maxAmount: string;
  minAmount: string;
  paymentStatus: OrderPaymentStatus | "all";
  q: string;
  slotName: string;
  source: OrderSource | "all";
  status: OrderStatus | "all";
};

const allSourceOptions: ComboboxOption[] = [{ label: "All sources", value: "all" }, ...orderSourceOptions];
const allFulfillmentOptions: ComboboxOption[] = [
  { label: "All fulfillment", value: "all" },
  ...fulfillmentModeOptions,
];
const allStatusOptions: ComboboxOption[] = [{ label: "All statuses", value: "all" }, ...orderStatusOptions];
const allPaymentStatusOptions: ComboboxOption[] = [
  { label: "All payment statuses", value: "all" },
  ...orderPaymentStatusOptions,
];

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

export function OrdersFilters({ className, filters, onApplied, slots }: OrdersFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>({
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
  });
  const slotOptions: ComboboxOption[] = [
    { label: "All slots", value: "all" },
    ...slots.map((slot) => ({ label: slot.name, value: slot.name })),
  ];
  const hasFilters =
    filters.createdFrom ||
    filters.createdTo ||
    filters.fulfillmentMode !== "all" ||
    filters.maxAmount ||
    filters.minAmount ||
    filters.paymentStatus !== "all" ||
    filters.q ||
    filters.slotName !== "all" ||
    filters.source !== "all" ||
    filters.status !== "all";

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams();
    params.set("page", "1");

    if (filters.pageSize !== 10) {
      params.set("pageSize", String(filters.pageSize));
    }

    for (const [key, value] of Object.entries(filterState)) {
      if (value && value !== "all") {
        params.set(key, value);
      }
    }

    router.push(params.toString() ? `/orders?${params.toString()}` : "/orders");
    onApplied?.();
  }

  function resetFilters() {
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
    router.push("/orders");
    onApplied?.();
  }

  return (
    <form className={cn("flex h-full min-h-0 flex-col", className)} onSubmit={applyFilters}>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
        <div>
          <h2 className="text-lg font-bold tracking-normal text-foreground">Filters</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Narrow orders by customer, value, slot, and status.</p>
        </div>

        <label className="grid gap-1.5">
          <FieldLabel>Customer or order</FieldLabel>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className={inputClasses("pl-9")}
              onChange={(event) => setFilterState((state) => ({ ...state, q: event.target.value }))}
              placeholder="Name, phone, or order no."
              value={filterState.q}
            />
          </div>
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Source</FieldLabel>
          <Combobox
            onValueChange={(source) => setFilterState((state) => ({ ...state, source: source as OrderSource | "all" }))}
            options={allSourceOptions}
            value={filterState.source}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Fulfillment</FieldLabel>
          <Combobox
            onValueChange={(fulfillmentMode) =>
              setFilterState((state) => ({ ...state, fulfillmentMode: fulfillmentMode as FulfillmentMode | "all" }))
            }
            options={allFulfillmentOptions}
            value={filterState.fulfillmentMode}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Status</FieldLabel>
          <Combobox
            onValueChange={(status) => setFilterState((state) => ({ ...state, status: status as OrderStatus | "all" }))}
            options={allStatusOptions}
            value={filterState.status}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Payment status</FieldLabel>
          <Combobox
            onValueChange={(paymentStatus) =>
              setFilterState((state) => ({ ...state, paymentStatus: paymentStatus as OrderPaymentStatus | "all" }))
            }
            options={allPaymentStatusOptions}
            value={filterState.paymentStatus}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Slot</FieldLabel>
          <Combobox
            onValueChange={(slotName) => setFilterState((state) => ({ ...state, slotName }))}
            options={slotOptions}
            searchPlaceholder="Search slots..."
            value={filterState.slotName}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Total amount</FieldLabel>
          <AmountRangePicker
            onChange={(value) =>
              setFilterState((state) => ({ ...state, maxAmount: value.max, minAmount: value.min }))
            }
            value={{ max: filterState.maxAmount, min: filterState.minAmount }}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Created at</FieldLabel>
          <DateRangePicker
            onChange={(value) =>
              setFilterState((state) => ({ ...state, createdFrom: value.from, createdTo: value.to }))
            }
            value={{ from: filterState.createdFrom, to: filterState.createdTo }}
          />
        </label>
      </div>

      <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t border-border bg-card p-4">
        <Button type="submit">
          <Search aria-hidden="true" className="size-4" />
          Apply
        </Button>
        <Button disabled={!hasFilters} onClick={resetFilters} type="button" variant="outline">
          <RotateCcw aria-hidden="true" className="size-4" />
          Reset
        </Button>
      </div>
    </form>
  );
}
