"use client";

import { Check, Clock, Loader2, RotateCcw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { updateSubscriptionPrepStatus } from "@/actions/prep-board.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PrepBoardRow } from "@/lib/prep-board/prep-board-data";
import { cn } from "@/lib/utils";

type PrepBoardClientProps = {
  date: string;
  rows: PrepBoardRow[];
};

const subscriptionStatuses = [
  { label: "Scheduled", value: "scheduled", Icon: RotateCcw },
  { label: "Served", value: "served", Icon: Check },
  { label: "Skipped", value: "skipped", Icon: Clock },
  { label: "Cancelled", value: "cancelled", Icon: X },
] as const;

function statusVariant(status: PrepBoardRow["status"]): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "served" || status === "ready") {
    return "success";
  }

  if (status === "skipped" || status === "in_prep") {
    return "warning";
  }

  if (status === "cancelled") {
    return "destructive";
  }

  return "muted";
}

function statusLabel(status: PrepBoardRow["status"]) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function PrepBoardClient({ date, rows }: PrepBoardClientProps) {
  const router = useRouter();
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  function changeDate(nextDate: string) {
    router.push(`/prep-board?date=${nextDate}`);
  }

  async function updateStatus(row: PrepBoardRow, status: (typeof subscriptionStatuses)[number]["value"]) {
    if (!row.serviceId || !row.subscriptionId) {
      return;
    }

    const pendingId = `${row.serviceId}-${status}`;
    setPendingKey(pendingId);

    try {
      await updateSubscriptionPrepStatus({
        serviceDate: date,
        subscriptionId: row.subscriptionId,
        subscriptionServiceId: row.serviceId,
        status,
      });
      router.refresh();
      toast.success("Prep status updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Prep status could not be updated.");
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <div className="grid gap-4">
      <section className="rounded-lg border border-border bg-card p-3 shadow-sm">
        <label className="grid gap-1.5">
          <span className="text-sm font-semibold text-foreground">Prep date</span>
          <input
            className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none focus:border-primary"
            onChange={(event) => changeDate(event.target.value)}
            type="date"
            value={date}
          />
        </label>
      </section>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm font-bold text-muted-foreground">No prep items for this date</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((row) => (
            <article className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm" key={row.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold tracking-normal text-foreground">{row.title}</h2>
                    <Badge variant={row.kind === "subscription" ? "outline" : "muted"}>
                      {row.kind === "subscription" ? "Subscription" : "Order"}
                    </Badge>
                    <Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">
                    {row.customerName}
                    {row.customerPhone ? ` - ${row.customerPhone}` : ""}
                  </p>
                </div>
                <div className="text-right text-sm font-bold text-foreground">
                  <p>{row.requestedTime || row.slotName || "No time"}</p>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">{row.fulfillmentMode}</p>
                </div>
              </div>

              {row.description ? <p className="text-sm leading-6 text-muted-foreground">{row.description}</p> : null}

              {row.items.length > 0 ? (
                <div className="grid gap-2">
                  {row.items.map((item) => (
                    <div className="rounded-lg border border-border bg-background p-3" key={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-bold text-foreground">{item.name}</p>
                        <span className="shrink-0 text-sm font-bold text-muted-foreground">{item.quantity}</span>
                      </div>
                      {item.note ? <p className="mt-1 text-xs font-semibold text-muted-foreground">{item.note}</p> : null}
                    </div>
                  ))}
                </div>
              ) : null}

              {row.addressText ? <p className="text-xs font-semibold text-muted-foreground">{row.addressText}</p> : null}

              {row.kind === "subscription" ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {subscriptionStatuses.map(({ Icon, label, value }) => {
                    const isPending = pendingKey === `${row.serviceId}-${value}`;

                    return (
                      <Button
                        className={cn(row.status === value && "border-primary text-primary")}
                        disabled={pendingKey !== null}
                        key={value}
                        onClick={() => void updateStatus(row, value)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        {isPending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Icon aria-hidden="true" className="size-4" />}
                        {label}
                      </Button>
                    );
                  })}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
