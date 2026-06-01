"use client";

import { RotateCcw, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import type { CustomerListFilters } from "@/lib/customers/customer-data";
import { cn } from "@/lib/utils";

type CustomersFiltersProps = {
  cityOptions: string[];
  className?: string;
  filters: CustomerListFilters;
  onApplied?: () => void;
  stateOptions: string[];
  tagOptions: string[];
};

type FilterState = {
  city: string;
  q: string;
  state: string;
  tags: string[];
};

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

function optionList(label: string, values: string[]): ComboboxOption[] {
  return [{ label, value: "all" }, ...values.map((value) => ({ label: value, value }))];
}

export function CustomersFilters({
  cityOptions,
  className,
  filters,
  onApplied,
  stateOptions,
  tagOptions,
}: CustomersFiltersProps) {
  const router = useRouter();
  const [filterState, setFilterState] = useState<FilterState>({
    city: filters.city,
    q: filters.q,
    state: filters.state,
    tags: filters.tags,
  });
  const hasFilters = Boolean(filters.city || filters.q || filters.state || filters.tags.length > 0);
  const cityComboboxOptions = optionList("All cities", cityOptions);
  const stateComboboxOptions = optionList("All states", stateOptions);

  function toggleTag(tag: string, checked: boolean) {
    setFilterState((state) => ({
      ...state,
      tags: checked ? [...state.tags, tag] : state.tags.filter((item) => item !== tag),
    }));
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const params = new URLSearchParams();
    params.set("page", "1");

    if (filters.pageSize !== 10) {
      params.set("pageSize", String(filters.pageSize));
    }

    if (filterState.q) {
      params.set("q", filterState.q);
    }

    if (filterState.city) {
      params.set("city", filterState.city);
    }

    if (filterState.state) {
      params.set("state", filterState.state);
    }

    for (const tag of filterState.tags) {
      params.append("tags", tag);
    }

    router.push(params.toString() ? `/customers?${params.toString()}` : "/customers");
    onApplied?.();
  }

  function resetFilters() {
    setFilterState({
      city: "",
      q: "",
      state: "",
      tags: [],
    });
    router.push("/customers");
    onApplied?.();
  }

  return (
    <form className={cn("flex h-full min-h-0 flex-col", className)} onSubmit={applyFilters}>
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4">
        <div>
          <h2 className="text-lg font-bold tracking-normal text-foreground">Filters</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Narrow customers by name, phone, tags, and location.</p>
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
              placeholder="Search name or phone"
              value={filterState.q}
            />
          </div>
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>City</FieldLabel>
          <Combobox
            disabled={cityComboboxOptions.length === 1}
            onValueChange={(city) => setFilterState((state) => ({ ...state, city: city === "all" ? "" : city }))}
            options={cityComboboxOptions}
            searchPlaceholder="Search cities..."
            value={filterState.city || "all"}
          />
        </label>

        <label className="grid gap-1.5">
          <FieldLabel>State</FieldLabel>
          <Combobox
            disabled={stateComboboxOptions.length === 1}
            onValueChange={(stateValue) =>
              setFilterState((state) => ({ ...state, state: stateValue === "all" ? "" : stateValue }))
            }
            options={stateComboboxOptions}
            searchPlaceholder="Search states..."
            value={filterState.state || "all"}
          />
        </label>

        <div className="grid gap-2">
          <FieldLabel>Tags</FieldLabel>
          {tagOptions.length === 0 ? (
            <p className="rounded-lg border border-border bg-background p-3 text-sm font-semibold text-muted-foreground">
              No customer tags yet.
            </p>
          ) : (
            <div className="grid max-h-56 gap-1 overflow-y-auto rounded-lg border border-border bg-background p-2">
              {tagOptions.map((tag) => (
                <label
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-muted"
                  key={tag}
                >
                  <Checkbox
                    checked={filterState.tags.includes(tag)}
                    onCheckedChange={(checked) => toggleTag(tag, checked === true)}
                  />
                  <span className="min-w-0 truncate text-sm font-semibold text-foreground">{tag}</span>
                </label>
              ))}
            </div>
          )}
        </div>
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
