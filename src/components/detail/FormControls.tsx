"use client";

import type React from "react";

import { cn } from "@/lib/utils";

export function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

export function textareaClasses(className?: string) {
  return cn(
    "min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

export function DetailField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-2 text-base font-bold text-foreground">{value}</div>
    </div>
  );
}

export function FormCard({
  children,
  title,
  description,
}: {
  children: React.ReactNode;
  title: string;
  description?: string;
}) {
  return (
    <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div>
        <h2 className="text-xl font-bold tracking-normal text-foreground">{title}</h2>
        {description ? <p className="mt-1 text-sm font-semibold text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function parseJsonField<T>(value: string, fallback: T, label: string): T {
  const trimmed = value.trim();

  if (!trimmed) {
    return fallback;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(`${label} must be valid JSON.`);
  }
}

