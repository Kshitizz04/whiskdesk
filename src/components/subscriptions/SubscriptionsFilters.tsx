"use client";

import { RotateCcw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { SubscriptionListFilters } from "@/lib/subscriptions/subscription-data";
import {
  subscriptionStatusOptions,
  type SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { cn } from "@/lib/utils";

type SubscriptionsFiltersProps = {
  className?: string;
  filters: SubscriptionListFilters;
  onApplied?: () => void;
};

type FilterState = {
  createdFrom: string;
  createdTo: string;
  q: string;
  startFrom: string;
  startTo: string;
  status: SubscriptionStatus | "all";
};

const allStatusOptions: ComboboxOption[] = [{ label: "All statuses", value: "all" }, ...subscriptionStatusOptions];

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

export function SubscriptionsFilters({ className, filters, onApplied }: SubscriptionsFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>({
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    q: filters.q,
    startFrom: filters.startFrom,
    startTo: filters.startTo,
    status: filters.status,
  });
  const hasFilters =
    filters.createdFrom ||
    filters.createdTo ||
    filters.q ||
    filters.startFrom ||
    filters.startTo ||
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

    router.push(params.toString() ? `/subscriptions?${params.toString()}` : "/subscriptions");
    onApplied?.();
  }

  function resetFilters() {
    setFilterState({
      createdFrom: "",
      createdTo: "",
      q: "",
      startFrom: "",
      startTo: "",
      status: "all",
    });
    router.push("/subscriptions");
    onApplied?.();
  }

  return (
    <form className={cn("flex h-full min-h-0 flex-col", className)} onSubmit={applyFilters}>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
        <div>
          <h2 className="text-lg font-bold tracking-normal text-foreground">Filters</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">
            Narrow subscriptions by customer, number, status, and dates.
          </p>
        </div>

        <label className="grid gap-1.5">
          <FieldLabel>Customer or subscription</FieldLabel>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className={inputClasses("pl-9")}
              onChange={(event) => setFilterState((state) => ({ ...state, q: event.target.value }))}
              placeholder="Name, phone, or subscription no."
              value={filterState.q}
            />
          </div>
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Status</FieldLabel>
          <Combobox
            onValueChange={(status) => setFilterState((state) => ({ ...state, status: status as SubscriptionStatus | "all" }))}
            options={allStatusOptions}
            value={filterState.status}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Start date</FieldLabel>
          <DateRangePicker
            onChange={(value) => setFilterState((state) => ({ ...state, startFrom: value.from, startTo: value.to }))}
            value={{ from: filterState.startFrom, to: filterState.startTo }}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>Created at</FieldLabel>
          <DateRangePicker
            onChange={(value) => setFilterState((state) => ({ ...state, createdFrom: value.from, createdTo: value.to }))}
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
