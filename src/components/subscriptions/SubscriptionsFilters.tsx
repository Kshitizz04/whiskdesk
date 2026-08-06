"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useEffect, useRef, useState } from "react";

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
};
type FilterState = Omit<SubscriptionListFilters, "page" | "pageSize">;

const allStatusOptions: ComboboxOption[] = [
  { label: "All statuses", value: "all" },
  ...subscriptionStatusOptions,
];

function stateFromFilters(filters: SubscriptionListFilters): FilterState {
  return {
    billingDue: filters.billingDue,
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    q: filters.q,
    startFrom: filters.startFrom,
    startTo: filters.startTo,
    status: filters.status,
  };
}

function buildQuery(state: FilterState, pageSize: number) {
  const params = new URLSearchParams({ page: "1" });
  if (pageSize !== 10) params.set("pageSize", String(pageSize));
  for (const [key, value] of Object.entries(state))
    if (value && value !== "all") params.set(key, String(value));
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

export function SubscriptionsFilters({
  className,
  filters,
}: SubscriptionsFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>(() =>
    stateFromFilters(filters),
  );
  const initialRender = useRef(true);
  const hasFilters = Object.values(filterState).some(
    (value) => value && value !== "all",
  );

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    if (
      (filterState.createdFrom && !filterState.createdTo) ||
      (filterState.startFrom && !filterState.startTo)
    )
      return;
    const timeout = window.setTimeout(
      () =>
        router.replace(
          `/subscriptions?${buildQuery(filterState, filters.pageSize)}`,
          { scroll: false },
        ),
      250,
    );
    return () => window.clearTimeout(timeout);
  }, [filterState, filters.pageSize, router]);

  function clearAll() {
    setFilterState({
      billingDue: false,
      createdFrom: "",
      createdTo: "",
      q: "",
      startFrom: "",
      startTo: "",
      status: "all",
    });
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="grid content-start gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">Filters</h2>
            <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
              Updates instantly
            </p>
          </div>
          <Button
            className="h-auto min-h-0 px-0 py-1 text-xs text-accent hover:bg-transparent hover:text-accent"
            disabled={!hasFilters}
            onClick={clearAll}
            type="button"
            variant="ghost"
          >
            <X aria-hidden="true" className="size-3" />
            Clear all
          </Button>
        </div>
        <label className="grid gap-1.5">
          <FieldLabel>Customer or subscription</FieldLabel>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              className={inputClasses("pl-8")}
              onChange={(event) =>
                setFilterState((state) => ({ ...state, q: event.target.value }))
              }
              placeholder="Name, phone or subscription no."
              value={filterState.q}
            />
          </div>
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Status</FieldLabel>
          <Combobox
            onValueChange={(status) =>
              setFilterState((state) => ({
                ...state,
                status: status as SubscriptionStatus | "all",
              }))
            }
            options={allStatusOptions}
            value={filterState.status}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Start date</FieldLabel>
          <DateRangePicker
            onChange={(value) =>
              setFilterState((state) => ({
                ...state,
                startFrom: value.from,
                startTo: value.to,
              }))
            }
            value={{ from: filterState.startFrom, to: filterState.startTo }}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Created date</FieldLabel>
          <DateRangePicker
            onChange={(value) =>
              setFilterState((state) => ({
                ...state,
                createdFrom: value.from,
                createdTo: value.to,
              }))
            }
            value={{ from: filterState.createdFrom, to: filterState.createdTo }}
          />
        </label>
      </div>
    </div>
  );
}
