"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { CustomerListFilters } from "@/lib/customers/customer-data";
import { cn } from "@/lib/utils";

type CustomersFiltersProps = {
  cityOptions: string[];
  className?: string;
  filters: CustomerListFilters;
  stateOptions: string[];
  tagOptions: string[];
};
type FilterState = Omit<CustomerListFilters, "page" | "pageSize">;

function options(label: string, values: string[]): ComboboxOption[] {
  return [
    { label, value: "all" },
    ...values.map((value) => ({ label: value, value })),
  ];
}
function stateFromFilters(filters: CustomerListFilters): FilterState {
  return {
    city: filters.city,
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    hasAddress: filters.hasAddress,
    newThisMonth: filters.newThisMonth,
    owesPayment: filters.owesPayment,
    q: filters.q,
    state: filters.state,
    tags: filters.tags,
  };
}
function buildQuery(state: FilterState, pageSize: number) {
  const params = new URLSearchParams({ page: "1" });
  if (pageSize !== 10) params.set("pageSize", String(pageSize));
  for (const [key, value] of Object.entries(state)) {
    if (key === "tags") {
      if ((value as string[]).length)
        params.set("tags", (value as string[]).join(","));
    } else if (value && value !== "all") params.set(key, String(value));
  }
  return params.toString();
}
function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-xs font-bold text-foreground">{children}</span>;
}

export function CustomersFilters({
  cityOptions,
  className,
  filters,
  stateOptions,
  tagOptions,
}: CustomersFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>(() =>
    stateFromFilters(filters),
  );
  const initial = useRef(true);
  const hasFilters = Object.entries(filterState).some(([key, value]) =>
    key === "tags" ? (value as string[]).length > 0 : Boolean(value),
  );
  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    if (filterState.createdFrom && !filterState.createdTo) return;
    const timeout = window.setTimeout(
      () =>
        router.replace(
          `/customers?${buildQuery(filterState, filters.pageSize)}`,
          { scroll: false },
        ),
      250,
    );
    return () => window.clearTimeout(timeout);
  }, [filterState, filters.pageSize, router]);
  function clearAll() {
    setFilterState({
      city: "",
      createdFrom: "",
      createdTo: "",
      hasAddress: false,
      newThisMonth: false,
      owesPayment: false,
      q: "",
      state: "",
      tags: [],
    });
  }
  function toggleTag(tag: string, checked: boolean) {
    setFilterState((state) => ({
      ...state,
      tags: checked
        ? [...state.tags, tag]
        : state.tags.filter((item) => item !== tag),
    }));
  }
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="grid content-start gap-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">Filters</h2>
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
            <X className="size-3" />
            Clear all
          </Button>
        </div>
        <label className="grid gap-1.5">
          <FieldLabel>Customer</FieldLabel>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              className="min-h-10 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-sm font-medium outline-none focus:border-primary"
              onChange={(event) =>
                setFilterState((state) => ({ ...state, q: event.target.value }))
              }
              placeholder="Search name or phone"
              value={filterState.q}
            />
          </div>
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>City</FieldLabel>
          <Combobox
            disabled={cityOptions.length === 0}
            onValueChange={(city) =>
              setFilterState((state) => ({
                ...state,
                city: city === "all" ? "" : city,
              }))
            }
            options={options("All cities", cityOptions)}
            value={filterState.city || "all"}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>State</FieldLabel>
          <Combobox
            disabled={stateOptions.length === 0}
            onValueChange={(stateValue) =>
              setFilterState((state) => ({
                ...state,
                state: stateValue === "all" ? "" : stateValue,
              }))
            }
            options={options("All states", stateOptions)}
            value={filterState.state || "all"}
          />
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium">
          <Checkbox
            checked={filterState.hasAddress}
            onCheckedChange={(checked) =>
              setFilterState((state) => ({
                ...state,
                hasAddress: checked === true,
              }))
            }
          />
          Has saved address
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
        <div className="grid gap-2">
          <FieldLabel>Tags</FieldLabel>
          {tagOptions.map((tag) => (
            <label
              className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-1 text-sm font-medium"
              key={tag}
            >
              <Checkbox
                checked={filterState.tags.includes(tag)}
                onCheckedChange={(checked) => toggleTag(tag, checked === true)}
              />
              {tag}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
