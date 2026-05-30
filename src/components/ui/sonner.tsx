"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      closeButton
      position="bottom-right"
      toastOptions={{
        classNames: {
          error: "border-destructive-border bg-destructive-muted text-destructive",
          success: "border-emerald-100 bg-emerald-50 text-emerald-700",
        },
      }}
    />
  );
}
