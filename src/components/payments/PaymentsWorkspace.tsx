"use client";
import { Columns3, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPayment } from "@/actions/payment.actions";
import { PaymentsFilters } from "@/components/payments/PaymentsFilters";
import {
  paymentColumns,
  PaymentExportButton,
  PaymentsTable,
  type PaymentColumnKey,
} from "@/components/payments/PaymentsTable";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  PaymentCustomerOption,
  PaymentListFilters,
  PaymentListMetrics,
  PaymentListRow,
} from "@/lib/payments/payment-data";
type Props = {
  customers: PaymentCustomerOption[];
  filters: PaymentListFilters;
  metrics: PaymentListMetrics;
  pageCount: number;
  payments: PaymentListRow[];
  total: number;
};
export function PaymentsWorkspace({
  customers,
  filters,
  metrics,
  pageCount,
  payments,
  total,
}: Props) {
  const router = useRouter();
  const [columns, setColumns] = useState<PaymentColumnKey[]>(
    paymentColumns.map((column) => column.key),
  );
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  async function add() {
    if (!customerId || !amount) return;
    setSaving(true);
    try {
      await createPayment({
        customerId,
        amount,
        method: "upi",
        notes: "",
        paidAt: new Date().toISOString(),
        provider: "",
        providerPaymentId: "",
        status: "successful",
        upiRef: "",
      });
      setOpen(false);
      setAmount("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
          <p className="mt-1 text-xs font-medium text-muted-foreground md:text-sm">
            Review received money, pending payments, allocation targets,
            methods, and references.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <PaymentExportButton filters={filters} />
          <Popover>
            <PopoverTrigger asChild>
              <Button
                className="hidden md:inline-flex"
                size="sm"
                type="button"
                variant="outline"
              >
                <Columns3 className="size-3.5" />
                Columns
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 p-2">
              <p className="px-2 py-1 text-sm font-bold">Visible columns</p>
              {paymentColumns.map((column) => (
                <label
                  className="flex min-h-9 cursor-pointer items-center gap-2 rounded px-2 text-sm hover:bg-muted"
                  key={column.key}
                >
                  <Checkbox
                    checked={columns.includes(column.key)}
                    onCheckedChange={(checked) =>
                      setColumns((current) =>
                        checked
                          ? [...current, column.key]
                          : current.length === 1
                            ? current
                            : current.filter((key) => key !== column.key),
                      )
                    }
                  />
                  {column.label}
                </label>
              ))}
            </PopoverContent>
          </Popover>
          <Button onClick={() => setOpen(true)} size="sm" type="button">
            <Plus className="size-3.5" />
            <span className="hidden sm:inline">Add payment</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 gap-5 md:grid-cols-[17rem_minmax(0,1fr)] md:items-start">
        <aside className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] self-start overflow-y-auto rounded-xl border border-border bg-card md:block">
          <PaymentsFilters filters={filters} key={JSON.stringify(filters)} />
        </aside>
        <PaymentsTable
          customers={customers}
          filters={filters}
          metrics={metrics}
          pageCount={pageCount}
          payments={payments}
          total={total}
          visibleColumns={columns}
        />
      </div>
      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Add payment</AlertDialogTitle>
          </AlertDialogHeader>
          <div className="grid gap-3">
            <Combobox
              onValueChange={setCustomerId}
              options={customers.map((customer) => ({
                label: `${customer.label} (${customer.phone})`,
                value: customer.id,
              }))}
              value={customerId}
            />
            <input
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
              inputMode="decimal"
              onChange={(event) => setAmount(event.target.value)}
              placeholder="Amount"
              value={amount}
            />
          </div>
          <AlertDialogFooter>
            <Button
              onClick={() => setOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={saving || !customerId || !amount}
              onClick={() => void add()}
              type="button"
            >
              {saving ? "Adding…" : "Add payment"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
