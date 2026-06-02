"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      toastOptions={{
        classNames: {
          error: "border-destructive-border bg-destructive-muted text-destructive shadow-lg",
          success: "border-emerald-200 bg-emerald-50 text-emerald-800 shadow-lg",
          info: "border-sky-200 bg-sky-50 text-sky-800 shadow-lg",
        },
      }}
    />
  );
}
