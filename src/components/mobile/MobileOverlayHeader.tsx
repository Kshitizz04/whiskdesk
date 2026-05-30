"use client";

import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MobileOverlayHeaderProps = {
  className?: string;
  onBack: () => void;
  title: string;
};

export function MobileOverlayHeader({ className, onBack, title }: MobileOverlayHeaderProps) {
  return (
    <header className={cn("shrink-0 bg-card shadow-md shadow-border", className)}>
      <div className="flex min-h-20 items-center gap-3 px-4">
        <Button aria-label="Go back" onClick={onBack} size="icon" type="button" variant="secondary">
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Button>
        <h1 className="min-w-0 truncate text-xl font-bold tracking-normal text-foreground">{title}</h1>
      </div>
    </header>
  );
}
