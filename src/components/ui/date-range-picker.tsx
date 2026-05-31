"use client";

import { Calendar, X } from "lucide-react";
import { format } from "date-fns";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DateRangeValue = {
  from: string;
  to: string;
};

type DateRangePickerProps = {
  className?: string;
  onChange: (value: DateRangeValue) => void;
  value: DateRangeValue;
};

function rangeLabel(value: DateRangeValue) {
  if (value.from && value.to) {
    return `${format(parseDateOnly(value.from), "LLL dd, y")} - ${format(parseDateOnly(value.to), "LLL dd, y")}`;
  }

  if (value.from) {
    return `From ${format(parseDateOnly(value.from), "LLL dd, y")}`;
  }

  if (value.to) {
    return `Until ${format(parseDateOnly(value.to), "LLL dd, y")}`;
  }

  return "Pick date range";
}

function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toDateOnly(value: Date | undefined) {
  return value ? format(value, "yyyy-MM-dd") : "";
}

function selectedRange(value: DateRangeValue): DateRange | undefined {
  if (!value.from && !value.to) {
    return undefined;
  }

  return {
    from: value.from ? parseDateOnly(value.from) : undefined,
    to: value.to ? parseDateOnly(value.to) : undefined,
  };
}

export function DateRangePicker({ className, onChange, value }: DateRangePickerProps) {
  const hasValue = Boolean(value.from || value.to);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className={cn("w-full justify-start px-3", className)} type="button" variant="outline">
          <Calendar aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className={cn("truncate", !hasValue && "text-muted-foreground")}>{rangeLabel(value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <div className="grid gap-3">
          <CalendarPicker
            defaultMonth={value.from ? parseDateOnly(value.from) : undefined}
            mode="range"
            numberOfMonths={1}
            onSelect={(range) => onChange({ from: toDateOnly(range?.from), to: toDateOnly(range?.to) })}
            selected={selectedRange(value)}
          />
          <Button
            className="mx-3 mb-3"
            disabled={!hasValue}
            onClick={() => onChange({ from: "", to: "" })}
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
