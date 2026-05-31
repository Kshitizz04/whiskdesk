"use client";

import { DayPicker, getDefaultClassNames, type DayPickerProps } from "react-day-picker";

import { cn } from "@/lib/utils";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: DayPickerProps) {
  const defaultClassNames = getDefaultClassNames();

  return (
    <DayPicker
      className={cn("p-3", className)}
      classNames={{
        root: cn(defaultClassNames.root, "w-fit"),
        months: cn(defaultClassNames.months, "flex flex-col gap-4 sm:flex-row"),
        month: cn(defaultClassNames.month, "space-y-3"),
        month_caption: cn(defaultClassNames.month_caption, "flex h-9 items-center justify-center"),
        caption_label: cn(defaultClassNames.caption_label, "text-sm font-bold text-foreground"),
        nav: cn(defaultClassNames.nav, "absolute right-3 top-3 flex items-center gap-1"),
        button_previous: cn(
          defaultClassNames.button_previous,
          "grid size-9 place-items-center rounded-lg border border-border bg-card text-foreground hover:bg-muted",
        ),
        button_next: cn(
          defaultClassNames.button_next,
          "grid size-9 place-items-center rounded-lg border border-border bg-card text-foreground hover:bg-muted",
        ),
        month_grid: cn(defaultClassNames.month_grid, "w-full border-collapse"),
        weekdays: cn(defaultClassNames.weekdays, "flex"),
        weekday: cn(defaultClassNames.weekday, "grid size-9 place-items-center text-xs font-bold text-muted-foreground"),
        week: cn(defaultClassNames.week, "mt-1 flex w-full"),
        day: cn(defaultClassNames.day, "relative grid size-9 place-items-center p-0 text-center text-sm"),
        day_button: cn(
          defaultClassNames.day_button,
          "grid size-9 place-items-center rounded-lg font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary",
        ),
        today: cn(defaultClassNames.today, "[&_.rdp-day_button]:border [&_.rdp-day_button]:border-primary"),
        outside: cn(defaultClassNames.outside, "opacity-35"),
        disabled: cn(defaultClassNames.disabled, "pointer-events-none opacity-35"),
        selected: cn(
          defaultClassNames.selected,
          "[&_.rdp-day_button]:bg-primary [&_.rdp-day_button]:text-primary-foreground [&_.rdp-day_button]:hover:bg-primary",
        ),
        range_start: cn(defaultClassNames.range_start, "rounded-l-lg bg-muted"),
        range_middle: cn(defaultClassNames.range_middle, "bg-muted [&_.rdp-day_button]:rounded-none"),
        range_end: cn(defaultClassNames.range_end, "rounded-r-lg bg-muted"),
        ...classNames,
      }}
      showOutsideDays={showOutsideDays}
      {...props}
    />
  );
}

export { Calendar };
