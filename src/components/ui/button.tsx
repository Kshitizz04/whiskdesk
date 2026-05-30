import * as React from "react";

import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "destructive" | "destructive-outline" | "ghost" | "outline" | "secondary";
type ButtonSize = "default" | "icon" | "sm";

const variantClasses: Record<ButtonVariant, string> = {
  default: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
  destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
  "destructive-outline":
    "border border-destructive-border bg-destructive-muted text-destructive shadow-sm hover:bg-destructive-border",
  ghost: "text-foreground hover:bg-muted",
  outline: "border border-border bg-card text-foreground shadow-sm hover:bg-muted",
  secondary: "bg-muted text-foreground hover:bg-border",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "min-h-11 px-4 py-2",
  icon: "size-11 p-0",
  sm: "min-h-9 px-3 py-1.5 text-sm",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  className,
  size = "default",
  variant = "default",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
