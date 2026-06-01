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
  X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type React from "react";
import { FormEvent, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { createCustomer, deleteCustomer, type CreateCustomerInput } from "@/actions/customer.actions";
import { CustomersFilters } from "@/components/customers/CustomersFilters";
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
import type { CustomerListFilters, CustomerListRow } from "@/lib/customers/customer-data";
import { cn, formatDate } from "@/lib/utils";

type CustomersTableProps = {
  cityOptions: string[];
  customers: CustomerListRow[];
  filters: CustomerListFilters;
  pageCount: number;
  stateOptions: string[];
  tagOptions: string[];
  total: number;
};

type ColumnKey = "customer" | "phone" | "tags" | "address" | "cityState" | "notes" | "createdAt";

type ColumnDef = {
  key: ColumnKey;
  label: string;
  className?: string;
};

type ColumnPrefs = {
  desktop: ColumnKey[];
  mobile: ColumnKey[];
};

type AddressFormState = {
  city: string;
  deliveryInstructions: string;
  label: string;
  landmark: string;
  line1: string;
  line2: string;
  phone: string;
  pincode: string;
  recipientName: string;
  state: string;
};

type CustomerFormState = {
  address: AddressFormState;
  name: string;
  notes: string;
  phone: string;
  tags: string;
  whatsappPhone: string;
};

const storageKey = "whiskdesk.customers.columns.v1";
const columns: ColumnDef[] = [
  { key: "customer", label: "Customer", className: "min-w-44" },
  { key: "phone", label: "Phone", className: "min-w-40" },
  { key: "tags", label: "Tags", className: "min-w-48" },
  { key: "address", label: "Primary address", className: "min-w-64" },
  { key: "cityState", label: "City / state", className: "min-w-40" },
  { key: "notes", label: "Notes", className: "min-w-56" },
  { key: "createdAt", label: "Created", className: "min-w-32" },
];
const allColumnKeys = columns.map((column) => column.key);
const defaultColumnPrefs: ColumnPrefs = {
  desktop: allColumnKeys,
  mobile: ["customer", "cityState"],
};
const defaultColumnPrefsSnapshot = JSON.stringify(defaultColumnPrefs);
const columnPrefsChangeEvent = "whiskdesk:customers-columns";
let hydrated = false;
const pageSizeOptions: ComboboxOption[] = [
  { label: "10 / page", value: "10" },
  { label: "25 / page", value: "25" },
  { label: "50 / page", value: "50" },
];

const addressInitialState: AddressFormState = {
  city: "",
  deliveryInstructions: "",
  label: "Home",
  landmark: "",
  line1: "",
  line2: "",
  phone: "",
  pincode: "",
  recipientName: "",
  state: "",
};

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

function customerFormFrom(): CustomerFormState {
  return {
    address: addressInitialState,
    name: "",
    notes: "",
    phone: "",
    tags: "",
    whatsappPhone: "",
  };
}

function addressHasValue(address: AddressFormState) {
  return Boolean(
    address.line1.trim() ||
      address.line2.trim() ||
      address.landmark.trim() ||
      address.city.trim() ||
      address.state.trim() ||
      address.pincode.trim() ||
      address.deliveryInstructions.trim() ||
      address.recipientName.trim() ||
      address.phone.trim(),
  );
}

function parseTags(value: string) {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const rawTag of value.split(",")) {
    const tag = rawTag.trim();
    const key = tag.toLocaleLowerCase();

    if (tag && !seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }

  return tags;
}

function toAddressInput(address: AddressFormState) {
  if (!addressHasValue(address)) {
    return null;
  }

  return {
    city: address.city,
    deliveryInstructions: address.deliveryInstructions,
    isDefault: true,
    label: address.label,
    landmark: address.landmark,
    line1: address.line1,
    line2: address.line2,
    phone: address.phone,
    pincode: address.pincode,
    recipientName: address.recipientName,
    state: address.state,
  };
}

function addressText(customer: CustomerListRow) {
  const address = customer.primaryAddress;

  if (!address) {
    return null;
  }

  return [address.line1, address.line2, address.pincode].filter(Boolean).join(", ");
}

function locationText(customer: CustomerListRow) {
  const address = customer.primaryAddress;

  if (!address) {
    return null;
  }

  return [address.city, address.state].filter(Boolean).join(", ");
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
    return stored ? JSON.stringify(columnPrefsFromSnapshot(stored)) : defaultColumnPrefsSnapshot;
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

function CellContent({ column, customer }: { column: ColumnKey; customer: CustomerListRow }) {
  if (column === "customer") {
    return (
      <div className="min-w-0">
        <p className="truncate font-bold text-foreground">{customer.name}</p>
        {customer.whatsappPhone ? (
          <p className="mt-0.5 truncate text-xs font-semibold text-muted-foreground">WhatsApp {customer.whatsappPhone}</p>
        ) : null}
      </div>
    );
  }

  if (column === "phone") {
    return <span className="font-semibold text-foreground">{customer.phone}</span>;
  }

  if (column === "tags") {
    return customer.tags.length > 0 ? (
      <div className="flex max-w-72 flex-wrap gap-1">
        {customer.tags.map((tag) => (
          <Badge key={tag} variant="muted">
            {tag}
          </Badge>
        ))}
      </div>
    ) : (
      <span className="text-muted-foreground">-</span>
    );
  }

  if (column === "address") {
    const text = addressText(customer);

    return text ? (
      <div className="min-w-0">
        <p className="truncate font-semibold text-foreground">{customer.primaryAddress?.label}</p>
        <p className="mt-0.5 line-clamp-2 text-sm font-medium text-muted-foreground">{text}</p>
      </div>
    ) : (
      <span className="text-muted-foreground">No address</span>
    );
  }

  if (column === "cityState") {
    const text = locationText(customer);
    return text ? <span className="font-semibold text-foreground">{text}</span> : <span className="text-muted-foreground">-</span>;
  }

  if (column === "createdAt") {
    return <span className="font-semibold text-foreground">{formatDate(customer.createdAt)}</span>;
  }

  return customer.notes ? (
    <span className="line-clamp-2 text-sm font-medium text-muted-foreground">{customer.notes}</span>
  ) : (
    <span className="text-muted-foreground">-</span>
  );
}

function AddressFields({
  address,
  onChange,
}: {
  address: AddressFormState;
  onChange: (address: AddressFormState) => void;
}) {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <FieldLabel>Label</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, label: event.target.value })}
            required
            value={address.label}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Recipient</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, recipientName: event.target.value })}
            value={address.recipientName}
          />
        </label>
      </div>

      <label className="grid gap-1.5">
        <FieldLabel>Address line 1</FieldLabel>
        <input
          className={inputClasses()}
          onChange={(event) => onChange({ ...address, line1: event.target.value })}
          required
          value={address.line1}
        />
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Address line 2</FieldLabel>
        <input
          className={inputClasses()}
          onChange={(event) => onChange({ ...address, line2: event.target.value })}
          value={address.line2}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5">
          <FieldLabel>City</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, city: event.target.value })}
            value={address.city}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>State</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, state: event.target.value })}
            value={address.state}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Pincode</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, pincode: event.target.value })}
            value={address.pincode}
          />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <FieldLabel>Landmark</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, landmark: event.target.value })}
            value={address.landmark}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Address phone</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, phone: event.target.value })}
            value={address.phone}
          />
        </label>
      </div>

      <label className="grid gap-1.5">
        <FieldLabel>Delivery instructions</FieldLabel>
        <textarea
          className={textareaClasses("min-h-20")}
          onChange={(event) => onChange({ ...address, deliveryInstructions: event.target.value })}
          value={address.deliveryInstructions}
        />
      </label>
    </div>
  );
}

export function CustomersTable({
  cityOptions,
  customers,
  filters,
  pageCount,
  stateOptions,
  tagOptions,
  total,
}: CustomersTableProps) {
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
  const [deleteTarget, setDeleteTarget] = useState<CustomerListRow | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState<CustomerFormState>(() => customerFormFrom());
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

    router.push(`/customers?${params.toString()}`);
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

  function openCustomerDrawer() {
    setCustomerForm(customerFormFrom());
    setAddressOpen(false);
    setFormError(null);
    setCustomerDrawerOpen(true);
  }

  function closeCustomerDrawer() {
    if (pendingCreate) {
      return;
    }

    setCustomerDrawerOpen(false);
    setFormError(null);
  }

  async function submitCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingCreate(true);
    setFormError(null);

    const input: CreateCustomerInput = {
      address: addressOpen ? toAddressInput(customerForm.address) : null,
      name: customerForm.name,
      notes: customerForm.notes,
      phone: customerForm.phone,
      tags: parseTags(customerForm.tags),
      whatsappPhone: customerForm.whatsappPhone,
    };

    try {
      await createCustomer(input);
      router.refresh();
      setCustomerForm(customerFormFrom());
      setAddressOpen(false);
      setCustomerDrawerOpen(false);
      toast.success("Customer created.");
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
      await deleteCustomer(deleteTarget.id);
      router.refresh();
      setDeleteTarget(null);
      toast.success("Customer deleted.");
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
            {total === 0 ? "No customers found" : `Showing ${firstRow}-${lastRow} of ${total}`}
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
            <Button onClick={openCustomerDrawer} type="button">
              <Plus aria-hidden="true" className="size-4" />
              Add customer
            </Button>
          </div>
        </div>

        {customers.length === 0 ? (
          <Empty>
            <EmptyTitle>No customers match these filters</EmptyTitle>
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
                  <TableHead className="sticky right-0 z-20 w-20 bg-card text-right shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow key={customer.id}>
                    {visibleColumns.map((column) => (
                      <TableCell className={column.className} key={column.key}>
                        <CellContent column={column.key} customer={customer} />
                      </TableCell>
                    ))}
                    <TableCell className="sticky right-0 z-10 bg-card shadow-[-8px_0_12px_-12px_rgba(16,38,58,0.55)]">
                      <div className="flex min-w-14 justify-end gap-1">
                        <TooltipIconButton
                          label="View customer"
                          onClick={() => router.push(`/customers/${customer.id}`)}
                        >
                          <Eye aria-hidden="true" className="size-4" />
                        </TooltipIconButton>
                        <TooltipIconButton
                          label="Delete customer"
                          onClick={() => setDeleteTarget(customer)}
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
            <DrawerDescription>Refine the customers list.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="p-0">
            <CustomersFilters
              cityOptions={cityOptions}
              filters={filters}
              onApplied={() => setFilterDrawerOpen(false)}
              stateOptions={stateOptions}
              tagOptions={tagOptions}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={(open) => (open ? setCustomerDrawerOpen(true) : closeCustomerDrawer())}
        open={customerDrawerOpen}
      >
        <DrawerContent className="h-[85dvh] md:h-dvh">
          <form className="flex h-full min-h-0 flex-col" onSubmit={submitCustomer}>
            <DrawerHeader>
              <DrawerTitle>Add customer</DrawerTitle>
              <DrawerDescription>Create a customer now, and add an address only when needed.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="grid content-start gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setCustomerForm((form) => ({ ...form, name: event.target.value }))}
                    required
                    value={customerForm.name}
                  />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Phone</FieldLabel>
                  <input
                    className={inputClasses()}
                    onChange={(event) => setCustomerForm((form) => ({ ...form, phone: event.target.value }))}
                    required
                    value={customerForm.phone}
                  />
                </label>
              </div>

              <label className="grid gap-1.5">
                <FieldLabel>WhatsApp phone</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setCustomerForm((form) => ({ ...form, whatsappPhone: event.target.value }))}
                  value={customerForm.whatsappPhone}
                />
              </label>

              <label className="grid gap-1.5">
                <FieldLabel>Tags</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setCustomerForm((form) => ({ ...form, tags: event.target.value }))}
                  placeholder="Regular, weekly, catering"
                  value={customerForm.tags}
                />
              </label>

              <label className="grid gap-1.5">
                <FieldLabel>Notes</FieldLabel>
                <textarea
                  className={textareaClasses("min-h-20")}
                  onChange={(event) => setCustomerForm((form) => ({ ...form, notes: event.target.value }))}
                  value={customerForm.notes}
                />
              </label>

              {addressOpen ? (
                <div className="grid gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">Address</p>
                    <Button
                      onClick={() => {
                        setAddressOpen(false);
                        setCustomerForm((form) => ({ ...form, address: addressInitialState }));
                      }}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <X aria-hidden="true" className="size-4" />
                      Remove
                    </Button>
                  </div>
                  <AddressFields
                    address={customerForm.address}
                    onChange={(address) => setCustomerForm((form) => ({ ...form, address }))}
                  />
                </div>
              ) : (
                <Button onClick={() => setAddressOpen(true)} type="button" variant="outline">
                  <Plus aria-hidden="true" className="size-4" />
                  Add address
                </Button>
              )}
            </DrawerBody>

            <div className="shrink-0 border-t border-border bg-card p-4">
              {formError ? <p className="mb-3 text-sm font-semibold text-destructive">{formError}</p> : null}
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={pendingCreate} onClick={closeCustomerDrawer} type="button" variant="outline">
                  Cancel
                </Button>
                <Button disabled={pendingCreate} type="submit">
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
            <AlertDialogTitle className="text-destructive">Delete customer</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {deleteTarget?.name ?? "this customer"} and any saved addresses. Customers with linked
              orders, payments, or subscriptions cannot be deleted.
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
