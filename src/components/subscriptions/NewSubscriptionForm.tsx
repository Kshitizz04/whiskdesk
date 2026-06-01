"use client";

import { ArrowLeft, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

import { createSubscription, type CreateSubscriptionInput } from "@/actions/subscription.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import type { SubscriptionCreationData } from "@/lib/subscriptions/subscription-data";
import {
  subscriptionBillingCycleOptions,
  subscriptionFrequencyOptions,
  subscriptionPriceModeOptions,
  subscriptionServiceSourceLabel,
  subscriptionStatusOptions,
  type SubscriptionBillingCycle,
  type SubscriptionFrequency,
  type SubscriptionPriceMode,
  type SubscriptionServiceSource,
  type SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { useTenantStore } from "@/store/tenant.store";
import { cn, formatINR } from "@/lib/utils";

type NewSubscriptionFormProps = {
  data: Extract<SubscriptionCreationData, { status: "authenticated" }>;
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

const dayOptions = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
];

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

function addressLabel(address: NewSubscriptionFormProps["data"]["customers"][number]["addresses"][number]) {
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
        <input
          className={inputClasses()}
          onChange={(event) => onChange({ ...address, landmark: event.target.value })}
          placeholder="Landmark"
          value={address.landmark}
        />
        <input
          className={inputClasses()}
          onChange={(event) => onChange({ ...address, city: event.target.value })}
          placeholder="City"
          value={address.city}
        />
        <input
          className={inputClasses()}
          onChange={(event) => onChange({ ...address, pincode: event.target.value })}
          placeholder="Pincode"
          value={address.pincode}
        />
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

export function NewSubscriptionForm({ data }: NewSubscriptionFormProps) {
  const router = useRouter();
  const tenantSettings = useTenantStore((state) => state.settings);
  const sourceOptions = useMemo(() => {
    const options: ComboboxOption[] = [];

    if (data.allowPlanSubscriptions && data.plans.length > 0) {
      options.push({ label: subscriptionServiceSourceLabel("plan"), value: "plan" });
    }

    if (data.allowProductSubscriptions && data.menuVariants.length > 0) {
      options.push({ label: subscriptionServiceSourceLabel("product"), value: "product" });
    }

    return options;
  }, [data.allowPlanSubscriptions, data.allowProductSubscriptions, data.menuVariants.length, data.plans.length]);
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
  const [sourceType, setSourceType] = useState<Exclude<SubscriptionServiceSource, "custom">>(
    (sourceOptions[0]?.value as Exclude<SubscriptionServiceSource, "custom"> | undefined) ?? "plan",
  );
  const [planId, setPlanId] = useState(data.plans[0]?.id ?? "");
  const firstCategory = data.menuCategories[0];
  const firstItem = firstCategory ? data.menuItems.find((item) => item.categoryId === firstCategory.id) : null;
  const firstVariant = firstItem ? defaultVariantFor(data, firstItem.id) : null;
  const [categoryId, setCategoryId] = useState(firstCategory?.id ?? "");
  const [menuItemId, setMenuItemId] = useState(firstItem?.id ?? "");
  const [variantId, setVariantId] = useState(firstVariant?.id ?? "");
  const selectedPlan = data.plans.find((plan) => plan.id === planId) ?? null;
  const selectedVariant = data.menuVariants.find((variant) => variant.id === variantId) ?? null;
  const [status, setStatus] = useState<SubscriptionStatus>("active");
  const [startDate, setStartDate] = useState(todayDate);
  const [endDate, setEndDate] = useState("");
  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>("monthly");
  const [priceMode, setPriceMode] = useState<SubscriptionPriceMode>("fixed_contract_price");
  const [cycleAmount, setCycleAmount] = useState(selectedPlan?.baseCycleAmount ?? selectedVariant?.price ?? "0");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState(selectedPlan?.baseCycleAmount ?? selectedVariant?.price ?? "0");
  const [pricingUnit, setPricingUnit] = useState(sourceType === "plan" ? "cycle" : selectedVariant?.pricingUnit ?? "piece");
  const [frequency, setFrequency] = useState<SubscriptionFrequency>("daily");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [fulfillmentMode, setFulfillmentMode] = useState<"delivery" | "pickup" | "dine_in">(tenantSettings.defaultFulfillmentMode);
  const [slotId, setSlotId] = useState(data.slots[0]?.id ?? "");
  const [requestedTime, setRequestedTime] = useState("");
  const [serviceDescription, setServiceDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const allowedModes = useMemo(() => {
    const modes = [
      tenantSettings.allowDelivery ? { label: "Delivery", value: "delivery" } : null,
      tenantSettings.allowPickup ? { label: "Pickup", value: "pickup" } : null,
      tenantSettings.allowDineIn ? { label: "Dine in", value: "dine_in" } : null,
    ].filter((mode): mode is { label: string; value: "delivery" | "pickup" | "dine_in" } => mode !== null);

    return modes.length > 0 ? modes : [{ label: "Delivery", value: "delivery" as const }];
  }, [tenantSettings.allowDelivery, tenantSettings.allowDineIn, tenantSettings.allowPickup]);

  const activeFulfillmentMode = allowedModes.some((mode) => mode.value === fulfillmentMode)
    ? fulfillmentMode
    : allowedModes[0].value;

  const customerOptions: ComboboxOption[] = data.customers.map((customer) => ({
    label: `${customer.name} (${customer.phone})`,
    value: customer.id,
  }));
  const addressOptions: ComboboxOption[] = selectedCustomer
    ? selectedCustomer.addresses.map((address) => ({ label: addressLabel(address), value: address.id }))
    : [];
  const planOptions: ComboboxOption[] = data.plans.map((plan) => ({ label: plan.name, value: plan.id }));
  const categoryOptions: ComboboxOption[] = data.menuCategories.map((category) => ({ label: category.name, value: category.id }));
  const itemOptions: ComboboxOption[] = data.menuItems
    .filter((item) => item.categoryId === categoryId)
    .map((item) => ({ label: item.name, value: item.id }));
  const variantOptions: ComboboxOption[] = data.menuVariants
    .filter((variant) => variant.menuItemId === menuItemId)
    .map((variant) => ({ label: `${variant.name} - ${formatINR(variant.price)} / ${variant.pricingUnit}`, value: variant.id }));
  const slotOptions: ComboboxOption[] = [
    { label: "No slot", value: "none" },
    ...data.slots.map((slot) => ({ label: `${slot.name} (${slot.startTime}-${slot.endTime})`, value: slot.id })),
  ];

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

  function handleSourceChange(nextSourceType: string) {
    const parsedSource = nextSourceType as Exclude<SubscriptionServiceSource, "custom">;
    setSourceType(parsedSource);

    if (parsedSource === "plan") {
      const plan = data.plans.find((candidate) => candidate.id === planId) ?? data.plans[0] ?? null;
      setPlanId(plan?.id ?? "");
      setCycleAmount(plan?.baseCycleAmount ?? "0");
      setUnitPrice(plan?.baseCycleAmount ?? "0");
      setPricingUnit("cycle");
      return;
    }

    const variant = data.menuVariants.find((candidate) => candidate.id === variantId) ?? firstVariant;
    setVariantId(variant?.id ?? "");
    setCycleAmount(variant?.price ?? "0");
    setUnitPrice(variant?.price ?? "0");
    setPricingUnit(variant?.pricingUnit ?? "piece");
  }

  function handlePlanChange(nextPlanId: string) {
    const plan = data.plans.find((candidate) => candidate.id === nextPlanId);
    setPlanId(nextPlanId);
    setCycleAmount(plan?.baseCycleAmount ?? "0");
    setUnitPrice(plan?.baseCycleAmount ?? "0");
  }

  function handleCategoryChange(nextCategoryId: string) {
    const item = data.menuItems.find((candidate) => candidate.categoryId === nextCategoryId);
    const variant = item ? defaultVariantFor(data, item.id) : null;
    setCategoryId(nextCategoryId);
    setMenuItemId(item?.id ?? "");
    setVariantId(variant?.id ?? "");
    setCycleAmount(variant?.price ?? "0");
    setUnitPrice(variant?.price ?? "0");
    setPricingUnit(variant?.pricingUnit ?? "piece");
  }

  function handleItemChange(nextMenuItemId: string) {
    const item = data.menuItems.find((candidate) => candidate.id === nextMenuItemId);
    const variant = defaultVariantFor(data, nextMenuItemId);
    setCategoryId(item?.categoryId ?? categoryId);
    setMenuItemId(nextMenuItemId);
    setVariantId(variant?.id ?? "");
    setCycleAmount(variant?.price ?? "0");
    setUnitPrice(variant?.price ?? "0");
    setPricingUnit(variant?.pricingUnit ?? "piece");
  }

  function handleVariantChange(nextVariantId: string) {
    const variant = data.menuVariants.find((candidate) => candidate.id === nextVariantId);
    setVariantId(nextVariantId);
    setCycleAmount(variant?.price ?? "0");
    setUnitPrice(variant?.price ?? "0");
    setPricingUnit(variant?.pricingUnit ?? "piece");
  }

  function toggleDay(day: number, checked: boolean) {
    setDaysOfWeek((current) => {
      if (checked) {
        return Array.from(new Set([...current, day])).sort();
      }

      return current.filter((value) => value !== day);
    });
  }

  async function submitSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);

    if (sourceOptions.length === 0) {
      setPending(false);
      setFormError("Enable a subscription feature and add an active plan or product first.");
      return;
    }

    if (customerMode === "existing" && !selectedCustomerId) {
      setPending(false);
      setFormError("Select a customer or add a new customer.");
      return;
    }

    const customerInput: CreateSubscriptionInput["customer"] =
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

    const commonService = {
      serviceDescription,
      quantity: Number(quantity || 0),
      unitPrice: Number(unitPrice || 0),
      pricingUnit,
      frequency,
      daysOfWeek: frequency === "custom_days" ? daysOfWeek : null,
      fulfillmentMode: activeFulfillmentMode,
      slotId: slotId === "none" ? null : slotId || null,
      requestedTime: requestedTime || null,
    };

    const service: CreateSubscriptionInput["service"] =
      sourceType === "plan"
        ? {
            ...commonService,
            sourceType: "plan",
            planId,
          }
        : {
            ...commonService,
            sourceType: "product",
            menuItemId,
            variantId,
          };

    const input: CreateSubscriptionInput = {
      customer: customerInput,
      status,
      startDate,
      endDate: endDate || null,
      billingCycle,
      priceMode,
      cycleAmount: Number(cycleAmount || 0),
      notes,
      service,
    };

    try {
      const subscription = await createSubscription(input);
      toast.success("Subscription created.");
      router.push(`/subscriptions/${subscription.id}`);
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
    <form className="grid gap-5" onSubmit={submitSubscription}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button onClick={() => router.push("/subscriptions")} type="button" variant="outline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Subscriptions
        </Button>
        <Button disabled={pending || sourceOptions.length === 0} type="submit">
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          Create subscription
        </Button>
      </div>

      {formError ? (
        <div className="rounded-lg border border-destructive-border bg-destructive-muted p-3 text-sm font-semibold text-destructive">
          {formError}
        </div>
      ) : null}

      {sourceOptions.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-4 text-sm font-semibold text-muted-foreground">
          Enable recurring products or subscription plans, then add at least one active product or plan.
        </div>
      ) : null}

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold tracking-normal">Customer</h2>
          <p className="mt-1 text-sm font-medium text-muted-foreground">Select a customer or add a new subscriber.</p>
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
          <Button onClick={addNewCustomer} type="button" variant={customerMode === "new" ? "secondary" : "outline"}>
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
              <AddressFields address={newAddress} onChange={setNewAddress} required={activeFulfillmentMode === "delivery"} />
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
        <h2 className="text-xl font-bold tracking-normal">Subscription</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <FieldLabel>Status</FieldLabel>
            <Combobox onValueChange={(value) => setStatus(value as SubscriptionStatus)} options={[...subscriptionStatusOptions]} value={status} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Start date</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setStartDate(event.target.value)} required type="date" value={startDate} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>End date</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setEndDate(event.target.value)} type="date" value={endDate} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Cycle amount</FieldLabel>
            <input className={inputClasses()} min={0} onChange={(event) => setCycleAmount(event.target.value)} step="0.01" type="number" value={cycleAmount} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <FieldLabel>Billing cycle</FieldLabel>
            <Combobox
              onValueChange={(value) => setBillingCycle(value as SubscriptionBillingCycle)}
              options={[...subscriptionBillingCycleOptions]}
              value={billingCycle}
            />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Price mode</FieldLabel>
            <Combobox
              onValueChange={(value) => setPriceMode(value as SubscriptionPriceMode)}
              options={[...subscriptionPriceModeOptions]}
              value={priceMode}
            />
          </label>
        </div>
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <h2 className="text-xl font-bold tracking-normal">Service</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <FieldLabel>Source</FieldLabel>
            <Combobox disabled={sourceOptions.length === 0} onValueChange={handleSourceChange} options={sourceOptions} value={sourceType} />
          </label>
          {sourceType === "plan" ? (
            <label className="grid gap-1.5">
              <FieldLabel>Plan</FieldLabel>
              <Combobox onValueChange={handlePlanChange} options={planOptions} searchPlaceholder="Search plans..." value={planId} />
            </label>
          ) : (
            <label className="grid gap-1.5">
              <FieldLabel>Category</FieldLabel>
              <Combobox onValueChange={handleCategoryChange} options={categoryOptions} searchPlaceholder="Search categories..." value={categoryId} />
            </label>
          )}
        </div>
        {sourceType === "product" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <FieldLabel>Menu item</FieldLabel>
              <Combobox onValueChange={handleItemChange} options={itemOptions} searchPlaceholder="Search products..." value={menuItemId} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Variant</FieldLabel>
              <Combobox onValueChange={handleVariantChange} options={variantOptions} value={variantId} />
            </label>
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5">
            <FieldLabel>Quantity</FieldLabel>
            <input className={inputClasses()} min={0.001} onChange={(event) => setQuantity(event.target.value)} required step="0.001" type="number" value={quantity} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Unit price</FieldLabel>
            <input className={inputClasses()} min={0} onChange={(event) => setUnitPrice(event.target.value)} required step="0.01" type="number" value={unitPrice} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Pricing unit</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setPricingUnit(event.target.value)} required value={pricingUnit} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <FieldLabel>Frequency</FieldLabel>
            <Combobox onValueChange={(value) => setFrequency(value as SubscriptionFrequency)} options={[...subscriptionFrequencyOptions]} value={frequency} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Fulfillment</FieldLabel>
            <Combobox onValueChange={(value) => setFulfillmentMode(value as typeof fulfillmentMode)} options={allowedModes} value={activeFulfillmentMode} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Slot</FieldLabel>
            <Combobox onValueChange={setSlotId} options={slotOptions} value={slotId || "none"} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Requested time</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setRequestedTime(event.target.value)} type="time" value={requestedTime} />
          </label>
        </div>
        {frequency === "custom_days" ? (
          <div className="grid gap-2">
            <FieldLabel>Days of week</FieldLabel>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
              {dayOptions.map((day) => (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 text-sm font-semibold" key={day.value}>
                  <input checked={daysOfWeek.includes(day.value)} onChange={(event) => toggleDay(day.value, event.target.checked)} type="checkbox" />
                  {day.label}
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <textarea
          className={textareaClasses("min-h-20")}
          onChange={(event) => setServiceDescription(event.target.value)}
          placeholder="Service description"
          value={serviceDescription}
        />
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <h2 className="text-xl font-bold tracking-normal">Notes</h2>
        <textarea className={textareaClasses()} onChange={(event) => setNotes(event.target.value)} placeholder="Internal notes" value={notes} />
      </section>
    </form>
  );
}

function defaultVariantFor(data: NewSubscriptionFormProps["data"], menuItemId: string) {
  const variants = data.menuVariants.filter((variant) => variant.menuItemId === menuItemId);
  return variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;
}
