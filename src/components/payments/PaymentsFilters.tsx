"use client";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { AmountRangePicker } from "@/components/ui/amount-range-picker";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import type { PaymentListFilters } from "@/lib/payments/payment-data";
import {
  paymentMethodOptions,
  paymentStatusOptions,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/payments/payment-options";
import { cn } from "@/lib/utils";
type Props = { className?: string; filters: PaymentListFilters };
type State = Omit<PaymentListFilters, "page" | "pageSize">;
const allMethods: ComboboxOption[] = [
  { label: "All methods", value: "all" },
  ...paymentMethodOptions,
];
const allStatuses: ComboboxOption[] = [
  { label: "All statuses", value: "all" },
  ...paymentStatusOptions,
];
const label = ({ children }: { children: React.ReactNode }) => (
  <span className="text-xs font-bold">{children}</span>
);
function query(state: State, size: number) {
  const params = new URLSearchParams({ page: "1" });
  if (size !== 10) params.set("pageSize", String(size));
  for (const [key, value] of Object.entries(state))
    if (value && value !== "all") params.set(key, String(value));
  return params.toString();
}
export function PaymentsFilters({ className, filters }: Props) {
  const router = useRouter();
  const [state, setState] = useState<State>({
    createdFrom: filters.createdFrom,
    createdTo: filters.createdTo,
    maxAmount: filters.maxAmount,
    method: filters.method,
    minAmount: filters.minAmount,
    q: filters.q,
    status: filters.status,
  });
  const initial = useRef(true);
  const has = Object.values(state).some((value) => value && value !== "all");
  useEffect(() => {
    if (initial.current) {
      initial.current = false;
      return;
    }
    if (state.createdFrom && !state.createdTo) return;
    const timer = window.setTimeout(
      () =>
        router.replace(`/payments?${query(state, filters.pageSize)}`, {
          scroll: false,
        }),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [state, filters.pageSize, router]);
  return (
    <div className={cn("grid content-start gap-4 p-4", className)}>
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold">Filters</h2>
          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            Updates instantly
          </p>
        </div>
        <Button
          className="h-auto min-h-0 px-0 py-1 text-xs text-accent hover:bg-transparent"
          disabled={!has}
          onClick={() =>
            setState({
              createdFrom: "",
              createdTo: "",
              maxAmount: "",
              method: "all",
              minAmount: "",
              q: "",
              status: "all",
            })
          }
          type="button"
          variant="ghost"
        >
          <X className="size-3" />
          Clear all
        </Button>
      </div>
      <label className="grid gap-1.5">
        {label({ children: "Customer" })}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            className="min-h-10 w-full rounded-lg border border-border bg-card pl-8 pr-3 text-sm font-medium outline-none focus:border-primary"
            onChange={(event) =>
              setState((current) => ({ ...current, q: event.target.value }))
            }
            placeholder="Search by name"
            value={state.q}
          />
        </div>
      </label>
      <label className="grid gap-1.5">
        {label({ children: "Status" })}
        <Combobox
          onValueChange={(status) =>
            setState((current) => ({
              ...current,
              status: status as PaymentStatus | "all",
            }))
          }
          options={allStatuses}
          value={state.status}
        />
      </label>
      <label className="grid gap-1.5">
        {label({ children: "Method" })}
        <Combobox
          onValueChange={(method) =>
            setState((current) => ({
              ...current,
              method: method as PaymentMethod | "all",
            }))
          }
          options={allMethods}
          value={state.method}
        />
      </label>
      <label className="grid gap-1.5">
        {label({ children: "Amount" })}
        <AmountRangePicker
          onChange={(value) =>
            setState((current) => ({
              ...current,
              minAmount: value.min,
              maxAmount: value.max,
            }))
          }
          value={{ min: state.minAmount, max: state.maxAmount }}
        />
      </label>
      <label className="grid gap-1.5">
        {label({ children: "Created date" })}
        <DateRangePicker
          onChange={(value) =>
            setState((current) => ({
              ...current,
              createdFrom: value.from,
              createdTo: value.to,
            }))
          }
          value={{ from: state.createdFrom, to: state.createdTo }}
        />
      </label>
    </div>
  );
}
