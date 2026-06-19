"use client";

import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type ComboboxOption = {
  label: string;
  value: string;
  disabled?: boolean;
};

type ComboboxProps = {
  disabled?: boolean;
  emptyText?: string;
  onValueChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  value: string;
};

export function Combobox({
  disabled,
  emptyText = "No results found.",
  onValueChange,
  options,
  placeholder = "Select option",
  searchPlaceholder = "Search...",
  value,
}: ComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const selectedOption = options.find((option) => option.value === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          aria-expanded={open}
          className="w-full justify-between min-w-0"
          disabled={disabled}
          role="combobox"
          type="button"
          variant="outline"
        >
          <span className="truncate">{selectedOption?.label ?? placeholder}</span>
          <ChevronsUpDown aria-hidden="true" className="size-4 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command className="overflow-hidden rounded-lg bg-card">
          <Command.Input
            className="h-10 w-full border-b border-border bg-background px-3 text-sm font-semibold outline-none placeholder:text-muted-foreground"
            placeholder={searchPlaceholder}
          />
          <Command.List className="max-h-64 overflow-y-auto p-1">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
              {emptyText}
            </Command.Empty>
            {options.map((option) => (
              <Command.Item
                className={cn(
                  "flex min-h-9 cursor-pointer items-center justify-between gap-2 rounded-md px-2 text-sm font-semibold text-foreground outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50 data-[selected=true]:bg-muted",
                )}
                disabled={option.disabled}
                key={option.value}
                onSelect={() => {
                  onValueChange(option.value);
                  setOpen(false);
                }}
                value={option.label}
              >
                <span>{option.label}</span>
                <Check
                  aria-hidden="true"
                  className={cn("size-4", value === option.value ? "opacity-100" : "opacity-0")}
                />
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
