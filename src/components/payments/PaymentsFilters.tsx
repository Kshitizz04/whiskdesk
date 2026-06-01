"use client";

import { RotateCcw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";

import { AmountRangePicker } from "@/components/ui/amount-range-picker";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { cn } from "@/lib/utils";
import type { PaymentListFilters } from "@/lib/payments/payment-data";
import {
  paymentMethodOptions,
  paymentStatusOptions,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/payments/payment-options";

type PaymentsFiltersProps = {
  className?: string;
  filters: PaymentListFilters;
  onApplied?: () => void;
};

type FilterState = {
  createdFrom: string;
  createdTo: string;
  maxAmount: string;
  method: PaymentMethod | "all";
  minAmount: string;
  q: string;
  status: PaymentStatus | "all";
};

const allMethodOptions: ComboboxOption[] = [
  { label: "All methods", value: "all" },
  ...paymentMethodOptions,
];
const allStatusOptions: ComboboxOption[] = [
  { label: "All statuses", value: "all" },
  ...paymentStatusOptions,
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

export function PaymentsFilters({ className, filters, onApplied }: PaymentsFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>({
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    maxAmount: filters.maxAmount,
    method: filters.method,
    minAmount: filters.minAmount,
    q: filters.q,
    status: filters.status,
  });
  const hasFilters =
    filters.createdFrom ||
    filters.createdTo ||
    filters.maxAmount ||
    filters.method !== "all" ||
    filters.minAmount ||
    filters.q ||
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

    router.push(params.toString() ? `/payments?${params.toString()}` : "/payments");
    onApplied?.();
  }

  function resetFilters() {
    setFilterState({
      createdFrom: "",
      createdTo: "",
      maxAmount: "",
      method: "all",
      minAmount: "",
      q: "",
      status: "all",
    });
    router.push("/payments");
    onApplied?.();
  }

  return (
    <form className={cn("flex h-full min-h-0 flex-col", className)} onSubmit={applyFilters}>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
        <div>
          <h2 className="text-lg font-bold tracking-normal text-foreground">Filters</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Narrow payments by customer, value, and date.</p>
        </div>

        <label className="grid gap-1.5">
          <FieldLabel>Customer</FieldLabel>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className={inputClasses("pl-9")}
              onChange={(event) => setFilterState((state) => ({ ...state, q: event.target.value }))}
              placeholder="Search by name"
              value={filterState.q}
            />
          </div>
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Status</FieldLabel>
          <Combobox
            onValueChange={(status) =>
              setFilterState((state) => ({ ...state, status: status as PaymentStatus | "all" }))
            }
            options={allStatusOptions}
            value={filterState.status}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Method</FieldLabel>
          <Combobox
            onValueChange={(method) =>
              setFilterState((state) => ({ ...state, method: method as PaymentMethod | "all" }))
            }
            options={allMethodOptions}
            value={filterState.method}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Amount</FieldLabel>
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
