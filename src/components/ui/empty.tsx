import * as React from "react";

import { cn } from "@/lib/utils";

function Empty({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "grid min-h-36 place-items-center rounded-lg border border-dashed border-border bg-card p-5 text-center",
        className,
      )}
      {...props}
    >
      <div className="grid justify-items-center gap-3">{children}</div>
    </div>
  );
}

function EmptyTitle({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm font-bold text-foreground", className)} {...props} />;
}

export { Empty, EmptyTitle };
