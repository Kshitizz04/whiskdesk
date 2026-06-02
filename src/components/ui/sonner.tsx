"use client";

import type { CSSProperties } from "react";
import { Toaster as SonnerToaster } from "sonner";

const sonnerTheme = {
  "--success-bg": "#ecfdf3",
  "--success-border": "#abefc6",
  "--success-text": "#067647",
  "--error-bg": "#fff1f0",
  "--error-border": "#fecdca",
  "--error-text": "#b42318",
  "--info-bg": "#eff8ff",
  "--info-border": "#b2ddff",
  "--info-text": "#175cd3",
} as CSSProperties;

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      richColors
      style={sonnerTheme}
      theme="light"
      toastOptions={{
        classNames: {
          toast: "shadow-lg",
          title: "font-semibold",
          description: "text-inherit",
        },
      }}
    />
  );
}
