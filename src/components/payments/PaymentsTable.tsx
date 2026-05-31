"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Eye,
  ListFilter,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type React from "react";
import { FormEvent, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { createPayment, deletePayment, type CreatePaymentInput } from "@/actions/payment.actions";
import { PaymentsFilters } from "@/components/payments/PaymentsFilters";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useIsDesktop from "@/hooks/useIsDesktop";
import type { PaymentCustomerOption, PaymentListFilters, PaymentListRow } from "@/lib/payments/payment-data";
import {
  paymentMethodLabel,
  paymentMethodOptions,
  paymentStatusLabel,
  paymentStatusOptions,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/payments/payment-options";
import { cn, formatDate, formatINR } from "@/lib/utils";

type PaymentsTableProps = {
  customers: PaymentCustomerOption[];
  filters: PaymentListFilters;
  pageCount: number;
  payments: PaymentListRow[];
  total: number;
};

type ColumnKey =
  | "customer"
  | "amount"
  | "status"
  | "method"
  | "paidAt"
  | "createdAt"
  | "provider"
  | "notes";

type ColumnDef = {
  key: ColumnKey;
  label: string;
  className?: string;
};

type ColumnPrefs = {
  desktop: ColumnKey[];
  mobile: ColumnKey[];
};

type PaymentFormState = {
  amount: string;
  customerId: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  provider: string;
  providerPaymentId: string;
  status: PaymentStatus;
  upiRef: string;
};

const storageKey = "whiskdesk.payments.columns.v2";
const legacyStorageKey = "whiskdesk.payments.columns.v1";
const columns: ColumnDef[] = [
  { key: "customer", label: "Customer", className: "min-w-44" },
  { key: "amount", label: "Amount", className: "min-w-28" },
  { key: "status", label: "Status", className: "min-w-28" },
  { key: "method", label: "Method", className: "min-w-32" },
  { key: "paidAt", label: "Paid at", className: "min-w-32" },
  { key: "createdAt", label: "Created", className: "min-w-32" },
  { key: "provider", label: "Provider / ref", className: "min-w-44" },
  { key: "notes", label: "Notes", className: "min-w-56" },
];
const allColumnKeys = columns.map((column) => column.key);
const defaultColumnPrefs: ColumnPrefs = {
  desktop: allColumnKeys,
  mobile: ["customer", "amount"],
};
const defaultColumnPrefsSnapshot = JSON.stringify(defaultColumnPrefs);
const columnPrefsChangeEvent = "whiskdesk:payments-columns";
let hydrated = false;
const pageSizeOptions = [
  { label: "10 / page", value: "10" },
  { label: "25 / page", value: "25" },
  { label: "50 / page", value: "50" },
];
const methodOptions: ComboboxOption[] = [...paymentMethodOptions];
const statusOptions: ComboboxOption[] = [...paymentStatusOptions];

function inputClasses(className?: string) {
  return cn(
    "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function textareaClasses(className?: string) {
  return cn(
    "min-h-24 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary",
    className,
  );
}

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-semibold text-foreground">{children}</span>;
}

function validateColumns(value: unknown): ColumnKey[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const allowed = new Set(allColumnKeys);
  const parsed = value.filter((item): item is ColumnKey => typeof item === "string" && allowed.has(item as ColumnKey));
  const unique = Array.from(new Set(parsed));
  return unique.length > 0 ? unique : null;
}

function columnPrefsFromSnapshot(snapshot: string) {
  try {
    const parsed = JSON.parse(snapshot) as Partial<ColumnPrefs>;

    return {
      desktop: validateColumns(parsed.desktop) ?? defaultColumnPrefs.desktop,
      mobile: validateColumns(parsed.mobile) ?? defaultColumnPrefs.mobile,
    };
  } catch {
    return defaultColumnPrefs;
  }
}

function getColumnPrefsSnapshot() {
  if (typeof window === "undefined") {
    return defaultColumnPrefsSnapshot;
  }

  try {
    const stored = window.localStorage.getItem(storageKey);

    if (stored) {
      return JSON.stringify(columnPrefsFromSnapshot(stored));
    }

    const legacy = window.localStorage.getItem(legacyStorageKey);
    const legacyMobile = legacy ? validateColumns(JSON.parse(legacy)) : null;

    return JSON.stringify({
      desktop: defaultColumnPrefs.desktop,
      mobile: legacyMobile ?? defaultColumnPrefs.mobile,
    });
  } catch {
    return defaultColumnPrefsSnapshot;
  }
}

function subscribeColumnPrefs(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(columnPrefsChangeEvent, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(columnPrefsChangeEvent, callback);
  };
}

function subscribeHydration(callback: () => void) {
  if (!hydrated) {
    hydrated = true;
    queueMicrotask(callback);
  }

  return () => undefined;
}

function paymentFormFrom(customers: PaymentCustomerOption[]): PaymentFormState {
  return {
    amount: "",
    customerId: customers[0]?.id ?? "",
    method: "upi",
    notes: "",
    paidAt: "",
    provider: "",
    providerPaymentId: "",
    status: "pending",
    upiRef: "",
  };
}

function statusVariant(status: PaymentStatus): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "successful") {
    return "success";
  }

  if (status === "failed") {
    return "destructive";
  }

  if (status === "pending") {
    return "warning";
  }

  return "muted";
}

function TooltipIconButton({
  children,
  label,
  variant = "outline",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button aria-label={label} size="icon" type="button" variant={variant} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function CellContent({ column, payment }: { column: ColumnKey; payment: PaymentListRow }) {
  if (column === "customer") {
    return (
      <div className="min-w-0">
        <p className="truncate font-bold text-foreground">{payment.customerName}</p>
        <p className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">{payment.customerPhone}</p>
      </div>
    );
  }

  if (column === "amount") {
    return <span className="font-bold text-foreground">{formatINR(payment.amount)}</span>;
  }

  if (column === "status") {
    return <Badge variant={statusVariant(payment.status)}>{paymentStatusLabel(payment.status)}</Badge>;
  }

  if (column === "method") {
    return <span className="font-semibold text-foreground">{paymentMethodLabel(payment.method)}</span>;
  }

  if (column === "paidAt") {
    return payment.paidAt ? (
      <span className="font-semibold text-foreground">{formatDate(payment.paidAt)}</span>
    ) : (
      <span className="text-muted-foreground">-</span>
    );
  }

  if (column === "createdAt") {
    return <span className="font-semibold text-foreground">{formatDate(payment.createdAt)}</span>;
  }

  if (column === "provider") {
    const ref = payment.upiRef ?? payment.providerPaymentId;

    return payment.provider || ref ? (
      <div className="min-w-0">
        {payment.provider ? <p className="truncate font-semibold text-foreground">{payment.provider}</p> : null}
        {ref ? <p className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">{ref}</p> : null}
      </div>
    ) : (
      <span className="text-muted-foreground">-</span>
    );
  }

  return payment.notes ? (
    <span className="line-clamp-2 text-sm font-medium text-muted-foreground">{payment.notes}</span>
  ) : (
    <span className="text-muted-foreground">-</span>
  );
}

export function PaymentsTable({ customers, filters, pageCount, payments, total }: PaymentsTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const isHydrated = useSyncExternalStore(subscribeHydration, () => hydrated, () => false);
  const columnPrefsSnapshot = useSyncExternalStore(
    subscribeColumnPrefs,
    getColumnPrefsSnapshot,
    () => defaultColumnPrefsSnapshot,
  );
  const columnPrefs = useMemo(() => columnPrefsFromSnapshot(columnPrefsSnapshot), [columnPrefsSnapshot]);
  const [deleteTarget, setDeleteTarget] = useState<PaymentListRow | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(() => paymentFormFrom(customers));
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingCreate, setPendingCreate] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const activeMode = isHydrated && isDesktop ? "desktop" : "mobile";
  const activeColumns = columnPrefs[activeMode];
  const orderedColumns = useMemo(
    () => [
      ...activeColumns.map((key) => columns.find((column) => column.key === key)).filter((column): column is ColumnDef => Boolean(column)),
      ...columns.filter((column) => !activeColumns.includes(column.key)),
    ],
    [activeColumns],
  );
  const visibleColumns = orderedColumns.filter((column) => activeColumns.includes(column.key));
  const firstRow = total === 0 ? 0 : (filters.page - 1) * filters.pageSize + 1;
  const lastRow = Math.min(total, filters.page * filters.pageSize);
  const customerOptions: ComboboxOption[] = customers.map((customer) => ({
    label: customer.phone ? `${customer.label} (${customer.phone})` : customer.label,
    value: customer.id,
  }));

  function updateColumnPrefs(nextColumns: ColumnKey[]) {
    const parsed = validateColumns(nextColumns) ?? defaultColumnPrefs[activeMode];
    const nextPrefs = { ...columnPrefs, [activeMode]: parsed };
    window.localStorage.setItem(storageKey, JSON.stringify(nextPrefs));
    window.dispatchEvent(new Event(columnPrefsChangeEvent));
  }

  function resetColumnsToDefault() {
    const nextPrefs = { ...columnPrefs, [activeMode]: defaultColumnPrefs[activeMode] };
    window.localStorage.setItem(storageKey, JSON.stringify(nextPrefs));
    window.dispatchEvent(new Event(columnPrefsChangeEvent));
  }

  function setQueryParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);

    if (key !== "page") {
      params.set("page", "1");
    }

    router.push(`/payments?${params.toString()}`);
  }

  function toggleColumn(column: ColumnKey, checked: boolean) {
    if (checked) {
      updateColumnPrefs([...activeColumns, column]);
      return;
    }

    if (activeColumns.length === 1) {
      return;
    }

    updateColumnPrefs(activeColumns.filter((key) => key !== column));
  }

  function moveColumn(column: ColumnKey, direction: -1 | 1) {
    const index = activeColumns.indexOf(column);

    if (index < 0) {
      return;
    }

    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= activeColumns.length) {
      return;
    }

    const nextColumns = [...activeColumns];
    const [item] = nextColumns.splice(index, 1);
    nextColumns.splice(nextIndex, 0, item);
    updateColumnPrefs(nextColumns);
  }

  function closePaymentDrawer() {
    if (pendingCreate) {
      return;
    }

    setPaymentDrawerOpen(false);
    setFormError(null);
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingCreate(true);
    setFormError(null);

    const input: CreatePaymentInput = {
      amount: paymentForm.amount,
      customerId: paymentForm.customerId,
      method: paymentForm.method,
      notes: paymentForm.notes,
      paidAt: paymentForm.paidAt,
      provider: paymentForm.provider,
      providerPaymentId: paymentForm.providerPaymentId,
      status: paymentForm.status,
      upiRef: paymentForm.upiRef,
    };

    try {
      await createPayment(input);
      router.refresh();
      setPaymentForm(paymentFormFrom(customers));
      setPaymentDrawerOpen(false);
      toast.success("Payment created.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPendingCreate(false);
    }
  }

  async function submitDelete() {
    if (!deleteTarget) {
      return;
    }

    setPendingDelete(true);

    try {
      await deletePayment(deleteTarget.id);
      router.refresh();
      setDeleteTarget(null);
      toast.success("Payment deleted.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setPendingDelete(false);
    }
  }

  return (
    <TooltipProvider delayDuration={250}>
      <div className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-muted-foreground">
            {total === 0 ? "No payments found" : `Showing ${firstRow}-${lastRow} of ${total}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="md:hidden" onClick={() => setFilterDrawerOpen(true)} type="button" variant="outline">
              <ListFilter aria-hidden="true" className="size-4" />
              Filters
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline">
                  <Columns3 aria-hidden="true" className="size-4" />
                  Columns
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-2">
                <div className="grid gap-1">
                  <div className="flex items-center justify-between gap-2 px-2 py-1">
                    <p className="text-sm font-bold text-foreground">
                      {activeMode === "desktop" ? "Desktop columns" : "Mobile columns"}
                    </p>
                    <Button onClick={resetColumnsToDefault} size="sm" type="button" variant="ghost">
                      <RotateCcw aria-hidden="true" className="size-4" />
                      Reset
                    </Button>
                  </div>
                  {orderedColumns.map((column) => {
                    const isVisible = activeColumns.includes(column.key);
                    const visibleIndex = activeColumns.indexOf(column.key);

                    return (
                      <div
                        className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 hover:bg-muted"
                        key={column.key}
                      >
                        <label className="flex min-w-0 cursor-pointer items-center gap-2">
                          <Checkbox
                            checked={isVisible}
                            onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                          />
                          <span className="truncate text-sm font-semibold text-foreground">{column.label}</span>
                        </label>
                        <div className="flex gap-1">
                          <Button
                            aria-label={`Move ${column.label} up`}
                            disabled={!isVisible || visibleIndex <= 0}
                            onClick={() => moveColumn(column.key, -1)}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowUp aria-hidden="true" className="size-4" />
                          </Button>
                          <Button
                            aria-label={`Move ${column.label} down`}
                            disabled={!isVisible || visibleIndex < 0 || visibleIndex >= activeColumns.length - 1}
                            onClick={() => moveColumn(column.key, 1)}
                            size="icon"
                            type="button"
                            variant="ghost"
                          >
                            <ArrowDown aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </PopoverContent>
            </Popover>
            <Button
              disabled={customers.length === 0}
              onClick={() => {
                setPaymentForm(paymentFormFrom(customers));
                setFormError(null);
                setPaymentDrawerOpen(true);
              }}
              type="button"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add payment
            </Button>
          </div>
        </div>

        {payments.length === 0 ? (
          <Empty>
            <EmptyTitle>No payments match these filters</EmptyTitle>
          </Empty>
        ) : (
          <div className="min-w-0 rounded-lg border border-border bg-card shadow-sm">
            <Table className="min-w-max">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {visibleColumns.map((column) => (
                    <TableHead className={column.className} key={column.key}>
                      {column.label}
                    </TableHead>
                  ))}
                  <TableHead className="sticky right-0 z-20 w-28 bg-card text-right shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    {visibleColumns.map((column) => (
                      <TableCell className={column.className} key={column.key}>
                        <CellContent column={column.key} payment={payment} />
                      </TableCell>
                    ))}
                    <TableCell className="sticky right-0 z-10 bg-card shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                      <div className="flex min-w-24 justify-end gap-1">
                        <TooltipIconButton
                          label="View payment"
                          onClick={() => router.push(`/payments/${payment.id}`)}
                        >
                          <Eye aria-hidden="true" className="size-4" />
                        </TooltipIconButton>
                        <TooltipIconButton
                          label="Delete payment"
                          onClick={() => setDeleteTarget(payment)}
                          variant="destructive-outline"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </TooltipIconButton>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-muted-foreground">
              Page {filters.page} of {pageCount}
            </p>
            <Combobox
              onValueChange={(pageSize) => setQueryParam("pageSize", pageSize)}
              options={pageSizeOptions}
              value={String(filters.pageSize)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              disabled={filters.page <= 1}
              onClick={() => setQueryParam("page", String(filters.page - 1))}
              type="button"
              variant="outline"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </Button>
            <Button
              disabled={filters.page >= pageCount}
              onClick={() => setQueryParam("page", String(filters.page + 1))}
              type="button"
              variant="outline"
            >
              Next
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={setFilterDrawerOpen}
        open={filterDrawerOpen}
      >
        <DrawerContent className="h-[85dvh] md:hidden">
          <DrawerHeader>
            <DrawerTitle>Filters</DrawerTitle>
            <DrawerDescription>Refine the payments list.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="pt-6">
            <PaymentsFilters filters={filters} onApplied={() => setFilterDrawerOpen(false)} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={(open) => (open ? setPaymentDrawerOpen(true) : closePaymentDrawer())}
        open={paymentDrawerOpen}
      >
        <DrawerContent className="h-[85dvh] md:h-dvh">
          <form className="flex h-full min-h-0 flex-col" onSubmit={submitPayment}>
            <DrawerHeader>
              <DrawerTitle>Add payment</DrawerTitle>
              <DrawerDescription>Record a customer payment. Linking to orders comes later.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="grid content-start gap-3">
              <label className="grid gap-1.5">
                <FieldLabel>Customer</FieldLabel>
                <Combobox
                  disabled={customerOptions.length === 0}
                  onValueChange={(customerId) => setPaymentForm((form) => ({ ...form, customerId }))}
                  options={customerOptions}
                  searchPlaceholder="Search customers..."
                  value={paymentForm.customerId}
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>Amount</FieldLabel>
                  <input
                    className={inputClasses()}
                    min={0}
                    onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))}
                    required
                    step="0.01"
                    type="number"
                    value={paymentForm.amount}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Paid at</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setPaymentForm((form) => ({ ...form, paidAt: event.target.value }))}
                    type="datetime-local"
                    value={paymentForm.paidAt}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>Method</FieldLabel>
                  <Combobox
                    onValueChange={(method) => setPaymentForm((form) => ({ ...form, method: method as PaymentMethod }))}
                    options={methodOptions}
                    value={paymentForm.method}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Status</FieldLabel>
                  <Combobox
                    onValueChange={(status) => setPaymentForm((form) => ({ ...form, status: status as PaymentStatus }))}
                    options={statusOptions}
                    value={paymentForm.status}
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>UPI ref</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setPaymentForm((form) => ({ ...form, upiRef: event.target.value }))}
                    value={paymentForm.upiRef}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Provider</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setPaymentForm((form) => ({ ...form, provider: event.target.value }))}
                    value={paymentForm.provider}
                  />
                </label>
              </div>

              <label className="grid gap-1.5">
                <FieldLabel>Provider payment id</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setPaymentForm((form) => ({ ...form, providerPaymentId: event.target.value }))}
                  value={paymentForm.providerPaymentId}
                />
              </label>

              <label className="grid gap-1.5">
                <FieldLabel>Notes</FieldLabel>
                <textarea
                  className={textareaClasses()}
                  onChange={(event) => setPaymentForm((form) => ({ ...form, notes: event.target.value }))}
                  value={paymentForm.notes}
                />
              </label>
            </DrawerBody>

            <div className="shrink-0 border-t border-border bg-card p-4">
              {formError ? <p className="mb-3 text-sm font-semibold text-destructive">{formError}</p> : null}
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={pendingCreate} onClick={closePaymentDrawer} type="button" variant="outline">
                  Cancel
                </Button>
                <Button disabled={pendingCreate || customers.length === 0} type="submit">
                  {pendingCreate ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
                  Save
                </Button>
              </div>
            </div>
          </form>
        </DrawerContent>
      </Drawer>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !pendingDelete) {
            setDeleteTarget(null);
          }
        }}
        open={deleteTarget !== null}
      >
        <AlertDialogContent className="border-destructive-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete payment</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the payment record for {deleteTarget?.customerName ?? "this customer"}. Any linked
              allocation rows will be removed by the database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              disabled={pendingDelete}
              onClick={() => setDeleteTarget(null)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button disabled={pendingDelete} onClick={() => void submitDelete()} type="button" variant="destructive">
              {pendingDelete ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TooltipProvider>
  );
}
