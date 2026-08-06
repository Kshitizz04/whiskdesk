"use client";

import { Columns3, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { SubscriptionsFilters } from "@/components/subscriptions/SubscriptionsFilters";
import {
  subscriptionColumns,
  SubscriptionExportButton,
  SubscriptionsTable,
  type SubscriptionColumnKey,
} from "@/components/subscriptions/SubscriptionsTable";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  SubscriptionListFilters,
  SubscriptionListMetrics,
  SubscriptionListRow,
} from "@/lib/subscriptions/subscription-data";

type SubscriptionsWorkspaceProps = {
  filters: SubscriptionListFilters;
  metrics: SubscriptionListMetrics;
  pageCount: number;
  subscriptions: SubscriptionListRow[];
  total: number;
};

export function SubscriptionsWorkspace({
  filters,
  metrics,
  pageCount,
  subscriptions,
  total,
}: SubscriptionsWorkspaceProps) {
  const router = useRouter();
  const [visibleColumns, setVisibleColumns] = useState<SubscriptionColumnKey[]>(
    subscriptionColumns.map((column) => column.key),
  );

  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Subscriptions
          </h1>
          <p className="mt-1 text-xs font-medium text-muted-foreground md:text-sm">
            Review recurring food services, pause states, billing cycles, and
            next service dates.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <SubscriptionExportButton filters={filters} />
          <Popover>
            <PopoverTrigger asChild>
              <Button
                className="hidden md:inline-flex"
                size="sm"
                type="button"
                variant="outline"
              >
                <Columns3 aria-hidden="true" className="size-3.5" />
                Columns
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-2">
              <p className="px-2 py-1 text-sm font-bold">Visible columns</p>
              {subscriptionColumns.map((column) => (
                <label
                  className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-muted"
                  key={column.key}
                >
                  <Checkbox
                    checked={visibleColumns.includes(column.key)}
                    onCheckedChange={(checked) =>
                      setVisibleColumns((current) =>
                        checked
                          ? [...current, column.key]
                          : current.length === 1
                            ? current
                            : current.filter((key) => key !== column.key),
                      )
                    }
                  />
                  <span>{column.label}</span>
                </label>
              ))}
            </PopoverContent>
          </Popover>
          <Button
            onClick={() => router.push("/subscriptions/new")}
            size="sm"
            type="button"
          >
            <Plus aria-hidden="true" className="size-3.5" />
            <span className="hidden sm:inline">Add subscription</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 gap-5 md:grid-cols-[17rem_minmax(0,1fr)] md:items-start">
        <aside className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] self-start overflow-y-auto rounded-xl border border-border bg-card md:block">
          <SubscriptionsFilters
            filters={filters}
            key={JSON.stringify(filters)}
          />
        </aside>
        <SubscriptionsTable
          filters={filters}
          metrics={metrics}
          pageCount={pageCount}
          subscriptions={subscriptions}
          total={total}
          visibleColumns={visibleColumns}
        />
      </div>
    </>
  );
}
