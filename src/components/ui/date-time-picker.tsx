"use client";

import { CalendarClock, X } from "lucide-react";
import { format } from "date-fns";
import type { DayPickerProps } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DateTimeValue = {
  date: string;
  time: string;
};

type DateTimePickerProps = {
  calendarDisabled?: DayPickerProps["disabled"];
  className?: string;
  dateLabel?: string;
  mode?: "date-time" | "date" | "time";
  onChange: (value: DateTimeValue) => void;
  placeholder?: string;
  timeLabel?: string;
  timeOptional?: boolean;
  value: DateTimeValue;
};

function parseDateOnly(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toDateOnly(value: Date | undefined) {
  return value ? format(value, "yyyy-MM-dd") : "";
}

function labelFor(value: DateTimeValue, mode: NonNullable<DateTimePickerProps["mode"]>, placeholder: string, timeOptional: boolean) {
  if (mode === "time") {
    return value.time || placeholder;
  }

  if (!value.date) {
    return placeholder;
  }

  const dateText = format(parseDateOnly(value.date), "LLL dd, y");
  if (mode === "date") {
    return dateText;
  }

  const timeText = value.time ? value.time : timeOptional ? "No time" : "";

  return timeText ? `${dateText} at ${timeText}` : dateText;
}

function setTimePart(value: DateTimeValue, part: "hour" | "minute", nextValue: string): DateTimeValue {
  const [rawHour, rawMinute] = value.time.split(":");
  const hour = rawHour || "00";
  const minute = rawMinute || "00";

  return {
    ...value,
    time: part === "hour" ? `${nextValue}:${minute}` : `${hour}:${nextValue}`,
  };
}

export function DateTimePicker({
  calendarDisabled,
  className,
  dateLabel = "Date",
  mode = "date-time",
  onChange,
  placeholder,
  timeLabel = "Time",
  timeOptional = false,
  value,
}: DateTimePickerProps) {
  const hasValue = Boolean(value.date || value.time);
  const resolvedPlaceholder = placeholder ?? (mode === "time" ? "Pick time" : "Pick date");

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button className={cn("w-full justify-start px-3", className)} type="button" variant="outline">
          <CalendarClock aria-hidden="true" className="size-4 text-muted-foreground" />
          <span className={cn("truncate", !hasValue && "text-muted-foreground")}>
            {labelFor(value, mode, resolvedPlaceholder, timeOptional)}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <div className="grid gap-3">
          {mode !== "time" ? (
            <Calendar
              defaultMonth={value.date ? parseDateOnly(value.date) : undefined}
              disabled={calendarDisabled}
              mode="single"
              onSelect={(date) => onChange({ ...value, date: toDateOnly(date) })}
              selected={value.date ? parseDateOnly(value.date) : undefined}
            />
          ) : null}
          {mode !== "date" ? (
            <div className={cn("grid gap-3 p-3", mode !== "time" && "border-t border-border pt-0")}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">{timeLabel}</span>
                <div className="flex items-center gap-2">
                  {timeOptional ? <span className="text-xs font-semibold text-muted-foreground">Optional</span> : null}
                  <Button
                    disabled={!value.time}
                    onClick={() => onChange({ ...value, time: "" })}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <X aria-hidden="true" className="size-4" />
                    Clear
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
                <div className="grid gap-1.5">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Hour</span>
                  <div className="grid max-h-32 grid-cols-4 gap-1 overflow-y-auto rounded-lg border border-border bg-background p-1">
                    {Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0")).map((hour) => (
                      <Button
                        className="min-h-8 px-2 py-1 text-xs"
                        key={hour}
                        onClick={() => onChange(setTimePart(value, "hour", hour))}
                        type="button"
                        variant={value.time.split(":")[0] === hour ? "secondary" : "ghost"}
                      >
                        {hour}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <span className="text-xs font-bold uppercase text-muted-foreground">Minute</span>
                  <div className="grid max-h-32 grid-cols-3 gap-1 overflow-y-auto rounded-lg border border-border bg-background p-1">
                    {Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0")).map((minute) => (
                      <Button
                        className="min-h-8 px-2 py-1 text-xs"
                        key={minute}
                        onClick={() => onChange(setTimePart(value, "minute", minute))}
                        type="button"
                        variant={value.time.split(":")[1] === minute ? "secondary" : "ghost"}
                      >
                        {minute}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
              {mode === "date-time" ? (
                <p className="text-xs font-semibold text-muted-foreground">{dateLabel}: select a calendar date, then set time if needed.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
