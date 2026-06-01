"use client";

import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

import { createOrder, type CreateOrderInput } from "@/actions/order.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import type { OrderCreationData } from "@/lib/orders/order-data";
import {
  fulfillmentModeLabel,
  fulfillmentModeOptions,
  orderPaymentStatusOptions,
  orderSourceOptions,
  orderStatusOptions,
  type FulfillmentMode,
  type OrderPaymentStatus,
  type OrderSource,
  type OrderStatus,
} from "@/lib/orders/order-options";
import { useTenantStore } from "@/store/tenant.store";
import { cn, formatINR } from "@/lib/utils";

type NewOrderFormProps = {
  data: Extract<OrderCreationData, { status: "authenticated" }>;
};

type AddressFormState = {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  deliveryInstructions: string;
  isDefault: boolean;
};

type LineItemFormState = {
  id: string;
  categoryId: string;
  menuItemId: string;
  variantId: string;
  quantity: string;
  discountAmount: string;
  taxRate: string;
  customerNote: string;
  kitchenNote: string;
};

const addressInitialState: AddressFormState = {
  label: "Home",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  deliveryInstructions: "",
  isDefault: false,
};

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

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

function addressHasValue(address: AddressFormState) {
  return Boolean(
    address.line1.trim() ||
      address.line2.trim() ||
      address.landmark.trim() ||
      address.city.trim() ||
      address.state.trim() ||
      address.pincode.trim(),
  );
}

function toAddressInput(address: AddressFormState) {
  if (!addressHasValue(address)) {
    return null;
  }

  return {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    deliveryInstructions: address.deliveryInstructions,
    isDefault: address.isDefault,
  };
}

function addressLabel(address: NewOrderFormProps["data"]["customers"][number]["addresses"][number]) {
  const location = [address.line1, address.city, address.pincode].filter(Boolean).join(", ");
  return location ? `${address.label} - ${location}` : address.label;
}

function AddressFields({
  address,
  onChange,
  required = false,
}: {
  address: AddressFormState;
  onChange: (address: AddressFormState) => void;
  required?: boolean;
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
          required={required}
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
          <FieldLabel>Landmark</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, landmark: event.target.value })}
            value={address.landmark}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>City</FieldLabel>
          <input
            className={inputClasses()}
            onChange={(event) => onChange({ ...address, city: event.target.value })}
            value={address.city}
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
      <textarea
        className={textareaClasses("min-h-20")}
        onChange={(event) => onChange({ ...address, deliveryInstructions: event.target.value })}
        placeholder="Delivery instructions"
        value={address.deliveryInstructions}
      />
    </div>
  );
}

export function NewOrderForm({ data }: NewOrderFormProps) {
  const router = useRouter();
  const tenantSettings = useTenantStore((state) => state.settings);
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const selectedCustomer = data.customers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addingAddress, setAddingAddress] = useState(false);
  const [newAddress, setNewAddress] = useState<AddressFormState>(addressInitialState);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerAddress, setNewCustomerAddress] = useState<AddressFormState>({ ...addressInitialState, isDefault: true });
  const [newCustomerAddressOpen, setNewCustomerAddressOpen] = useState(false);
  const [source, setSource] = useState<OrderSource>("manual");
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>(tenantSettings.defaultFulfillmentMode);
  const [status, setStatus] = useState<OrderStatus>("confirmed");
  const [paymentStatus, setPaymentStatus] = useState<OrderPaymentStatus>("unpaid");
  const [scheduledDate, setScheduledDate] = useState(todayDate);
  const [slotId, setSlotId] = useState(data.slots[0]?.id ?? "");
  const [requestedTime, setRequestedTime] = useState("");
  const [dineInLabel, setDineInLabel] = useState("");
  const [partySize, setPartySize] = useState("");
  const [notes, setNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [items, setItems] = useState<LineItemFormState[]>(() => [newLineItem(data)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const allowedModes = useMemo(() => {
    const allowed = fulfillmentModeOptions.filter((option) => {
      if (option.value === "delivery") {
        return tenantSettings.allowDelivery;
      }
      if (option.value === "pickup") {
        return tenantSettings.allowPickup;
      }
      return tenantSettings.allowDineIn;
    });

    return allowed.length > 0 ? allowed : fulfillmentModeOptions;
  }, [tenantSettings.allowDelivery, tenantSettings.allowDineIn, tenantSettings.allowPickup]);

  const activeFulfillmentMode = allowedModes.some((mode) => mode.value === fulfillmentMode)
    ? fulfillmentMode
    : allowedModes[0].value;

  const customerOptions: ComboboxOption[] = data.customers.map((customer) => ({
    label: `${customer.name} (${customer.phone})`,
    value: customer.id,
  }));
  const categoryOptions: ComboboxOption[] = data.menuCategories.map((category) => ({
    label: category.name,
    value: category.id,
  }));
  const slotOptions: ComboboxOption[] = [
    { label: "No slot", value: "none" },
    ...data.slots.map((slot) => ({ label: `${slot.name} (${slot.startTime}-${slot.endTime})`, value: slot.id })),
  ];
  const addressOptions: ComboboxOption[] = selectedCustomer
    ? selectedCustomer.addresses.map((address) => ({ label: addressLabel(address), value: address.id }))
    : [];

  const totals = items.reduce(
    (sum, item) => {
      const variant = data.menuVariants.find((candidate) => candidate.id === item.variantId);
      const quantity = Number(item.quantity || 0);
      const discount = Number(item.discountAmount || 0);
      const taxRate = Number(item.taxRate || 0);
      const gross = Number(variant?.price ?? 0) * quantity;
      const discounted = Math.max(0, gross - discount);
      const tax = discounted * (taxRate / 100);

      return {
        subtotal: sum.subtotal + gross,
        discount: sum.discount + discount,
        tax: sum.tax + tax,
        total: sum.total + discounted + tax,
      };
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );

  function updateLine(index: number, next: LineItemFormState) {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? next : item)));
  }

  function handleCategoryChange(index: number, categoryId: string) {
    const item = data.menuItems.find((candidate) => candidate.categoryId === categoryId);
    const variant = item ? defaultVariantFor(data, item.id) : null;
    updateLine(index, {
      ...items[index],
      categoryId,
      menuItemId: item?.id ?? "",
      variantId: variant?.id ?? "",
    });
  }

  function handleItemChange(index: number, menuItemId: string) {
    const item = data.menuItems.find((candidate) => candidate.id === menuItemId);
    const variant = defaultVariantFor(data, menuItemId);
    updateLine(index, {
      ...items[index],
      categoryId: item?.categoryId ?? items[index].categoryId,
      menuItemId,
      variantId: variant?.id ?? "",
    });
  }

  function addLineItem() {
    setItems((current) => [...current, newLineItem(data)]);
  }

  function removeLineItem(index: number) {
    setItems((current) => (current.length === 1 ? current : current.filter((_, itemIndex) => itemIndex !== index)));
  }

  function selectCustomer(customerId: string) {
    setCustomerMode("existing");
    setSelectedCustomerId(customerId);
    const customer = data.customers.find((candidate) => candidate.id === customerId);
    setSelectedAddressId(customer?.addresses.find((address) => address.isDefault)?.id ?? customer?.addresses[0]?.id ?? "");
    setAddingAddress(false);
  }

  function addNewCustomer() {
    setCustomerMode("new");
    setSelectedCustomerId("");
    setSelectedAddressId("");
    setAddingAddress(false);
    setNewAddress(addressInitialState);
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);

    if (customerMode === "existing" && !selectedCustomerId) {
      setPending(false);
      setFormError("Select a customer or add a new customer.");
      return;
    }

    const customerInput: CreateOrderInput["customer"] =
      customerMode === "existing"
        ? {
            mode: "existing",
            customerId: selectedCustomerId,
            addressId: addingAddress ? null : selectedAddressId || null,
            newAddress: addingAddress ? toAddressInput(newAddress) : null,
          }
        : {
            mode: "new",
            name: newCustomerName,
            phone: newCustomerPhone,
            address: toAddressInput(newCustomerAddress),
          };

    const input: CreateOrderInput = {
      customer: customerInput,
      source,
      fulfillmentMode: activeFulfillmentMode,
      status,
      paymentStatus,
      scheduledDate,
      slotId: slotId === "none" ? null : slotId || null,
      requestedTime: requestedTime || null,
      dineInLabel,
      partySize: partySize ? Number(partySize) : null,
      notes,
      internalNotes,
      items: items.map((item) => ({
        categoryId: item.categoryId,
        menuItemId: item.menuItemId,
        variantId: item.variantId,
        quantity: Number(item.quantity || 0),
        discountAmount: Number(item.discountAmount || 0),
        taxRate: Number(item.taxRate || 0),
        customerNote: item.customerNote,
        kitchenNote: item.kitchenNote,
      })),
    };

    try {
      const order = await createOrder(input);
      toast.success("Order created.");
      router.push(`/orders/${order.id}`);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="grid gap-5" onSubmit={submitOrder}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button onClick={() => router.push("/orders")} type="button" variant="outline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Orders
        </Button>
        <Button disabled={pending || data.menuVariants.length === 0} type="submit">
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          Create order
        </Button>
      </div>

      {formError ? (
        <div className="rounded-lg border border-destructive-border bg-destructive-muted p-3 text-sm font-semibold text-destructive">
          {formError}
        </div>
      ) : null}

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-normal">Customer</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Search by name or phone, select a customer, or add a new one.</p>
        </div>
        <label className="grid gap-1.5">
          <FieldLabel>Customer</FieldLabel>
          <Combobox
            emptyText="No customers found."
            onValueChange={selectCustomer}
            options={customerOptions}
            placeholder="Search and select customer"
            searchPlaceholder="Search name or phone..."
            value={customerMode === "existing" ? selectedCustomerId : ""}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={addNewCustomer}
            type="button"
            variant={customerMode === "new" ? "secondary" : "outline"}
          >
            <Plus aria-hidden="true" className="size-4" />
            Add new customer
          </Button>
          {customerMode === "existing" && selectedCustomer ? (
            <Button onClick={() => setAddingAddress(true)} type="button" variant="outline">
              <Plus aria-hidden="true" className="size-4" />
              Add new address
            </Button>
          ) : null}
        </div>

        {customerMode === "existing" && selectedCustomer ? (
          <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-foreground">{selectedCustomer.name}</span>
              <Badge variant="muted">{selectedCustomer.phone}</Badge>
            </div>
            {addingAddress ? (
              <AddressFields address={newAddress} onChange={setNewAddress} required />
            ) : (
              <label className="grid gap-1.5">
                <FieldLabel>Address</FieldLabel>
                <Combobox
                  disabled={addressOptions.length === 0}
                  emptyText="No addresses yet."
                  onValueChange={setSelectedAddressId}
                  options={addressOptions}
                  searchPlaceholder="Search addresses..."
                  value={selectedAddressId}
                />
              </label>
            )}
          </div>
        ) : null}

        {customerMode === "new" ? (
          <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <FieldLabel>Name</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setNewCustomerName(event.target.value)}
                  required
                  value={newCustomerName}
                />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Phone</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setNewCustomerPhone(event.target.value)}
                  required
                  value={newCustomerPhone}
                />
              </label>
            </div>
            {activeFulfillmentMode !== "delivery" && !newCustomerAddressOpen ? (
              <Button onClick={() => setNewCustomerAddressOpen(true)} type="button" variant="outline">
                <Plus aria-hidden="true" className="size-4" />
                Add address
              </Button>
            ) : null}
            {activeFulfillmentMode === "delivery" || newCustomerAddressOpen ? (
              <AddressFields
                address={newCustomerAddress}
                onChange={setNewCustomerAddress}
                required={activeFulfillmentMode === "delivery"}
              />
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <h2 className="text-xl font-bold tracking-normal">Order details</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <FieldLabel>Source</FieldLabel>
            <Combobox onValueChange={(value) => setSource(value as OrderSource)} options={[...orderSourceOptions]} value={source} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Fulfillment</FieldLabel>
            <Combobox
              onValueChange={(value) => setFulfillmentMode(value as FulfillmentMode)}
              options={allowedModes.map((mode) => ({ label: fulfillmentModeLabel(mode.value), value: mode.value }))}
              value={activeFulfillmentMode}
            />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Status</FieldLabel>
            <Combobox onValueChange={(value) => setStatus(value as OrderStatus)} options={[...orderStatusOptions]} value={status} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Payment</FieldLabel>
            <Combobox
              onValueChange={(value) => setPaymentStatus(value as OrderPaymentStatus)}
              options={[...orderPaymentStatusOptions]}
              value={paymentStatus}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5 sm:col-span-2">
            <FieldLabel>Schedule</FieldLabel>
            <DateTimePicker
              dateLabel="Scheduled date"
              onChange={(value) => {
                setScheduledDate(value.date);
                setRequestedTime(value.time);
              }}
              timeLabel="Requested time"
              timeOptional
              value={{ date: scheduledDate, time: requestedTime }}
            />
          </div>
          <label className="grid gap-1.5">
            <FieldLabel>Slot</FieldLabel>
            <Combobox onValueChange={setSlotId} options={slotOptions} value={slotId || "none"} />
          </label>
          {activeFulfillmentMode === "dine_in" ? (
            <label className="grid gap-1.5">
              <FieldLabel>Party size</FieldLabel>
              <input className={inputClasses()} min={1} onChange={(event) => setPartySize(event.target.value)} type="number" value={partySize} />
            </label>
          ) : null}
        </div>
        {activeFulfillmentMode === "dine_in" ? (
          <label className="grid gap-1.5">
            <FieldLabel>Dine-in label</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setDineInLabel(event.target.value)} required value={dineInLabel} />
          </label>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-normal">Items</h2>
          <Button disabled={data.menuVariants.length === 0} onClick={addLineItem} type="button" variant="outline">
            <Plus aria-hidden="true" className="size-4" />
            Add item
          </Button>
        </div>
        {data.menuVariants.length === 0 ? (
          <p className="rounded-lg border border-border bg-background p-3 text-sm font-semibold text-muted-foreground">
            Add active menu items and variants before creating orders.
          </p>
        ) : null}
        <div className="grid gap-3">
          {items.map((item, index) => {
            const itemOptions = data.menuItems
              .filter((menuItem) => menuItem.categoryId === item.categoryId)
              .map((menuItem) => ({ label: menuItem.name, value: menuItem.id }));
            const variantOptions = data.menuVariants
              .filter((variant) => variant.menuItemId === item.menuItemId)
              .map((variant) => ({ label: `${variant.name} - ${formatINR(variant.price)} / ${variant.pricingUnit}`, value: variant.id }));

            return (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={item.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-foreground">Item {index + 1}</p>
                  <Button disabled={items.length === 1} onClick={() => removeLineItem(index)} size="icon" type="button" variant="ghost">
                    <Trash2 aria-hidden="true" className="size-4" />
                  </Button>
                </div>
                <div className="grid gap-3 lg:grid-cols-3">
                  <label className="grid gap-1.5">
                    <FieldLabel>Category</FieldLabel>
                    <Combobox onValueChange={(value) => handleCategoryChange(index, value)} options={categoryOptions} value={item.categoryId} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Menu item</FieldLabel>
                    <Combobox onValueChange={(value) => handleItemChange(index, value)} options={itemOptions} searchPlaceholder="Search items..." value={item.menuItemId} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Variant</FieldLabel>
                    <Combobox onValueChange={(value) => updateLine(index, { ...item, variantId: value })} options={variantOptions} value={item.variantId} />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1.5">
                    <FieldLabel>Quantity</FieldLabel>
                    <input
                      className={inputClasses()}
                      inputMode="numeric"
                      min={1}
                      onChange={(event) => {
                        if (/^\d*$/.test(event.target.value)) {
                          updateLine(index, { ...item, quantity: event.target.value });
                        }
                      }}
                      pattern="[0-9]*"
                      required
                      type="text"
                      value={item.quantity}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Discount</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => updateLine(index, { ...item, discountAmount: event.target.value })} step="0.01" type="number" value={item.discountAmount} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Tax %</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => updateLine(index, { ...item, taxRate: event.target.value })} step="0.01" type="number" value={item.taxRate} />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateLine(index, { ...item, customerNote: event.target.value })} placeholder="Customer note" value={item.customerNote} />
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateLine(index, { ...item, kitchenNote: event.target.value })} placeholder="Kitchen note" value={item.kitchenNote} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <h2 className="text-xl font-bold tracking-normal">Notes and total</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <textarea className={textareaClasses()} onChange={(event) => setNotes(event.target.value)} placeholder="Customer notes" value={notes} />
          <textarea className={textareaClasses()} onChange={(event) => setInternalNotes(event.target.value)} placeholder="Internal notes" value={internalNotes} />
        </div>
        <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-80">
          <div className="flex justify-between text-sm font-semibold text-muted-foreground">
            <span>Subtotal</span>
            <span>{formatINR(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm font-semibold text-muted-foreground">
            <span>Discount</span>
            <span>{formatINR(totals.discount)}</span>
          </div>
          <div className="flex justify-between text-sm font-semibold text-muted-foreground">
            <span>Tax</span>
            <span>{formatINR(totals.tax)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
            <span>Total</span>
            <span>{formatINR(totals.total)}</span>
          </div>
        </div>
      </section>
    </form>
  );
}

function defaultVariantFor(data: NewOrderFormProps["data"], menuItemId: string) {
  const variants = data.menuVariants.filter((variant) => variant.menuItemId === menuItemId);
  return variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;
}

function newLineItem(data: NewOrderFormProps["data"]): LineItemFormState {
  const category = data.menuCategories[0];
  const item = category ? data.menuItems.find((candidate) => candidate.categoryId === category.id) : undefined;
  const variant = item ? defaultVariantFor(data, item.id) : null;

  return {
    id: crypto.randomUUID(),
    categoryId: category?.id ?? "",
    menuItemId: item?.id ?? "",
    variantId: variant?.id ?? "",
    quantity: "1",
    discountAmount: "0",
    taxRate: "0",
    customerNote: "",
    kitchenNote: "",
  };
}
