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
  initialCustomerId?: string;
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

export function NewOrderForm({ data, initialCustomerId = "" }: NewOrderFormProps) {
  const router = useRouter();
  const tenantSettings = useTenantStore((state) => state.settings);
  const initialCustomer = data.customers.find((customer) => customer.id === initialCustomerId) ?? null;
  const [customerMode, setCustomerMode] = useState<"existing" | "new">("existing");
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomer?.id ?? "");
  const selectedCustomer = data.customers.find((customer) => customer.id === selectedCustomerId) ?? null;
  const [selectedAddressId, setSelectedAddressId] = useState(
    initialCustomer?.addresses.find((address) => address.isDefault)?.id ?? initialCustomer?.addresses[0]?.id ?? "",
  );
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

  const lineSummaries = items.map((item, index) => ({
    ...lineSummaryFor(data, item),
    index,
    item,
  }));
  const totals = lineSummaries.reduce(
    (sum, item) => {
      return {
        discountedBase: sum.discountedBase + item.discountedBase,
        discount: sum.discount + item.discount,
        quantity: sum.quantity + item.quantity,
        subtotal: sum.subtotal + item.gross,
        tax: sum.tax + item.tax,
        total: sum.total + item.total,
      };
    },
    { discountedBase: 0, discount: 0, quantity: 0, subtotal: 0, tax: 0, total: 0 },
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
    <form className="mx-auto grid w-full max-w-6xl gap-4 py-5 md:py-8" onSubmit={submitOrder}>
      <div className="flex items-center justify-between gap-3">
        <Button onClick={() => router.push("/orders")} type="button" variant="ghost">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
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
        <StepHeading index={1} title="Customer" />
        <div className="grid gap-2 sm:grid-cols-2">
          <Button onClick={() => setCustomerMode("existing")} type="button" variant={customerMode === "existing" ? "secondary" : "outline"}>
            Existing customer
          </Button>
          <Button onClick={addNewCustomer} type="button" variant={customerMode === "new" ? "secondary" : "outline"}>
            New customer
          </Button>
        </div>
        {customerMode === "existing" ? (
          <div className="grid gap-3">
            <label className="grid gap-1.5">
              <FieldLabel>Customer</FieldLabel>
              <Combobox
                emptyText="No customers found."
                onValueChange={selectCustomer}
                options={customerOptions}
                placeholder="Select customer"
                searchPlaceholder="Search customers..."
                value={selectedCustomerId}
              />
            </label>
            {selectedCustomer ? (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground">{selectedCustomer.name}</span>
                  <Badge variant="muted">{selectedCustomer.phone}</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <label className="grid gap-1.5">
                    <FieldLabel>Default address</FieldLabel>
                    <Combobox
                      disabled={addingAddress || addressOptions.length === 0}
                      emptyText="No addresses yet."
                      onValueChange={setSelectedAddressId}
                      options={addressOptions}
                      placeholder="Select address"
                      searchPlaceholder="Search addresses..."
                      value={selectedAddressId}
                    />
                  </label>
                  <Button onClick={() => setAddingAddress((current) => !current)} type="button" variant="outline">
                    {addingAddress ? "Use saved address" : "Add address"}
                  </Button>
                </div>
                {addingAddress ? <AddressFields address={newAddress} onChange={setNewAddress} required /> : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <FieldLabel>Name</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setNewCustomerName(event.target.value)}
                  required={customerMode === "new"}
                  value={newCustomerName}
                />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Phone</FieldLabel>
                <input
                  className={inputClasses()}
                  onChange={(event) => setNewCustomerPhone(event.target.value)}
                  required={customerMode === "new"}
                  value={newCustomerPhone}
                />
              </label>
            </div>
            {activeFulfillmentMode !== "delivery" ? (
              <Button onClick={() => setNewCustomerAddressOpen((current) => !current)} type="button" variant="outline">
                {newCustomerAddressOpen ? "Hide address" : "Add address"}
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
        )}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={2} title="Order details" />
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
          <label className="grid gap-1.5">
            <FieldLabel>Scheduled date</FieldLabel>
            <DateTimePicker
              mode="date"
              onChange={(value) => setScheduledDate(value.date)}
              placeholder="Pick date"
              value={{ date: scheduledDate, time: "" }}
            />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Requested time</FieldLabel>
            <DateTimePicker
              mode="time"
              onChange={(value) => setRequestedTime(value.time)}
              placeholder="Pick time"
              timeOptional
              value={{ date: "", time: requestedTime }}
            />
          </label>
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
          <StepHeading index={3} title="Items" />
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
            const summary = lineSummaryFor(data, item);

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
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                  <SummaryPill label="Line total" value={formatINR(summary.total)} />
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
        <StepHeading index={4} title="Cost summary" />
        <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-96">
          <SummaryRow label="Order lines" value={items.length.toLocaleString("en-IN")} />
          <SummaryRow label="Total quantity" value={totals.quantity.toLocaleString("en-IN")} />
          <SummaryRow label="Subtotal" value={formatINR(totals.subtotal)} />
          <SummaryRow label="Discount" value={formatINR(totals.discount)} />
          <SummaryRow label="Discounted base" value={formatINR(totals.discountedBase)} />
          <SummaryRow label="Tax" value={formatINR(totals.tax)} />
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
            <span>Total</span>
            <span>{formatINR(totals.total)}</span>
          </div>
        </div>
        <div className="grid gap-2">
          <p className="text-sm font-bold text-foreground">Line breakdown</p>
          <div className="grid gap-2">
            {lineSummaries.map((line) => (
              <div className="grid gap-1 rounded-lg border border-border bg-background p-3 text-sm" key={line.item.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-foreground">
                  <span>
                    Item {line.index + 1}: {line.label}
                  </span>
                  <Badge variant="outline">
                    {line.quantity.toLocaleString("en-IN")} x {formatINR(line.unitPrice)}
                  </Badge>
                </div>
                <p className="text-xs font-semibold text-muted-foreground">
                  Base {formatINR(line.gross)} - discount {formatINR(line.discount)} - tax {formatINR(line.tax)} - total {formatINR(line.total)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={5} title="Notes" />
        <div className="grid gap-3 sm:grid-cols-2">
          <textarea className={textareaClasses()} onChange={(event) => setNotes(event.target.value)} placeholder="Customer notes" value={notes} />
          <textarea className={textareaClasses()} onChange={(event) => setInternalNotes(event.target.value)} placeholder="Internal notes" value={internalNotes} />
        </div>
      </section>
    </form>
  );
}

function StepHeading({ index, title }: { index: number; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
        {index}
      </span>
      <h2 className="text-xl font-bold tracking-normal">{title}</h2>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm font-semibold text-muted-foreground">
      <span>{label}</span>
      <span className="text-right text-foreground">{value}</span>
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid content-center rounded-lg border border-border bg-background px-3 py-2">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <span className="text-sm font-bold text-foreground">{value}</span>
    </div>
  );
}

function lineSummaryFor(data: NewOrderFormProps["data"], item: LineItemFormState) {
  const menuItem = data.menuItems.find((candidate) => candidate.id === item.menuItemId);
  const variant = data.menuVariants.find((candidate) => candidate.id === item.variantId);
  const quantity = Number(item.quantity || 0);
  const unitPrice = Number(variant?.price ?? 0);
  const discount = Number(item.discountAmount || 0);
  const taxRate = Number(item.taxRate || 0);
  const gross = unitPrice * quantity;
  const discountedBase = Math.max(0, gross - discount);
  const tax = discountedBase * (taxRate / 100);
  const total = discountedBase + tax;
  const label = [menuItem?.name, variant?.name].filter(Boolean).join(" - ") || "Select item";

  return {
    discountedBase,
    discount,
    gross,
    label,
    quantity,
    tax,
    total,
    unitPrice,
  };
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
