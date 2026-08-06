"use client";

import { Columns3, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { createCustomer } from "@/actions/customer.actions";
import { CustomersFilters } from "@/components/customers/CustomersFilters";
import {
  customerColumns,
  CustomerExportButton,
  CustomersTable,
  type CustomerColumnKey,
} from "@/components/customers/CustomersTable";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type {
  CustomerListFilters,
  CustomerListMetrics,
  CustomerListRow,
} from "@/lib/customers/customer-data";

type Props = {
  cityOptions: string[];
  customers: CustomerListRow[];
  filters: CustomerListFilters;
  metrics: CustomerListMetrics;
  pageCount: number;
  stateOptions: string[];
  tagOptions: string[];
  total: number;
};

export function CustomersWorkspace({
  cityOptions,
  customers,
  filters,
  metrics,
  pageCount,
  stateOptions,
  tagOptions,
  total,
}: Props) {
  const router = useRouter();
  const [columns, setColumns] = useState<CustomerColumnKey[]>(
    customerColumns.map((column) => column.key),
  );
  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  async function addCustomer() {
    if (!name.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      await createCustomer({
        name,
        phone,
        tags: [],
        notes: "",
        whatsappPhone: "",
        address: null,
      });
      setNewOpen(false);
      setName("");
      setPhone("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Customers
          </h1>
          <p className="mt-1 text-xs font-medium text-muted-foreground md:text-sm">
            Find customers by phone, address, tags, history, and order/payment
            activity.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <CustomerExportButton filters={filters} />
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
              {customerColumns.map((column) => (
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
          <Button onClick={() => setNewOpen(true)} size="sm" type="button">
            <Plus className="size-3.5" />
            <span className="hidden sm:inline">Add customer</span>
            <span className="sm:hidden">New</span>
          </Button>
        </div>
      </header>
      <div className="grid min-w-0 gap-5 md:grid-cols-[17rem_minmax(0,1fr)] md:items-start">
        <aside className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] self-start overflow-y-auto rounded-xl border border-border bg-card md:block">
          <CustomersFilters
            cityOptions={cityOptions}
            filters={filters}
            key={JSON.stringify(filters)}
            stateOptions={stateOptions}
            tagOptions={tagOptions}
          />
        </aside>
        <CustomersTable
          cityOptions={cityOptions}
          customers={customers}
          filters={filters}
          metrics={metrics}
          pageCount={pageCount}
          stateOptions={stateOptions}
          tagOptions={tagOptions}
          total={total}
          visibleColumns={columns}
        />
      </div>
      <AlertDialog onOpenChange={setNewOpen} open={newOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Add customer</AlertDialogTitle>
          </AlertDialogHeader>
          <div className="grid gap-3">
            <input
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
              onChange={(event) => setName(event.target.value)}
              placeholder="Customer name"
              value={name}
            />
            <input
              className="min-h-10 rounded-lg border border-border bg-card px-3 text-sm"
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Phone number"
              value={phone}
            />
          </div>
          <AlertDialogFooter>
            <Button
              onClick={() => setNewOpen(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={saving || !name.trim() || !phone.trim()}
              onClick={() => void addCustomer()}
              type="button"
            >
              {saving ? "Adding…" : "Add customer"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
