"use client";

import * as React from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SheetProps {
  children: React.ReactNode;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function Sheet({ children, onOpenChange, open }: SheetProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        aria-label="Close drawer"
        className="absolute inset-0 bg-slate-950/25"
        onClick={() => onOpenChange(false)}
        type="button"
      />
      {children}
    </div>
  );
}

export function SheetContent({
  children,
  className,
  onClose,
}: React.HTMLAttributes<HTMLDivElement> & { onClose: () => void }) {
  return (
    <aside
      className={cn(
        "absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l border-border bg-card p-6 text-card-foreground shadow-2xl",
        className,
      )}
    >
      <Button
        aria-label="Close drawer"
        className="absolute right-4 top-4"
        onClick={onClose}
        size="icon"
        type="button"
        variant="ghost"
      >
        <X aria-hidden="true" className="size-5" />
      </Button>
      {children}
    </aside>
  );
}

export function SheetHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5 pr-12", className)} {...props} />;
}

export function SheetTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={cn("text-2xl font-bold tracking-normal", className)} {...props} />;
}

export function SheetDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}
