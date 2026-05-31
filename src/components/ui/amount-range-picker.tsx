"use client";

import { IndianRupee, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type AmountRangeValue = {
  max: string;
  min: string;
};

type AmountRangePickerProps = {
  className?: string;
  onChange: (value: AmountRangeValue) => void;
  value: AmountRangeValue;
};

function amountLabel(value: AmountRangeValue) {
  if (value.min && value.max) {
    return `Rs ${value.min} - Rs ${value.max}`;
  }

  if (value.min) {
    return `From Rs ${value.min}`;
  }

  if (value.max) {
    return `Up to Rs ${value.max}`;
  }

  return "Any amount";
}

function inputClasses() {
  return "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary";
}

export function AmountRangePicker({ className, onChange, value }: AmountRangePickerProps) {
  const hasValue = Boolean(value.min || value.max);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className={cn("w-full justify-start px-3", className)} type="button" variant="outline">
          <IndianRupee aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className={cn("truncate", !hasValue && "text-muted-foreground")}>{amountLabel(value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3">
        <div className="grid gap-3">
          <div>
            <p className="text-sm font-bold text-foreground">Amount</p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">Filter by payment value.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold text-foreground">Min</span>
              <input
                className={inputClasses()}
                min={0}
                onChange={(event) => onChange({ ...value, min: event.target.value })}
                placeholder="0"
                step="0.01"
                type="number"
                value={value.min}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold text-foreground">Max</span>
              <input
                className={inputClasses()}
                min={0}
                onChange={(event) => onChange({ ...value, max: event.target.value })}
                placeholder="5000"
                step="0.01"
                type="number"
                value={value.max}
              />
            </label>
          </div>
          <Button
            disabled={!hasValue}
            onClick={() => onChange({ max: "", min: "" })}
            type="button"
            variant="outline"
          >
            <X aria-hidden="true" className="size-4" />
            Clear range
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
