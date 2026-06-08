"use client";

import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

import { createSubscription, type CreateSubscriptionInput } from "@/actions/subscription.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import type { SubscriptionCreationData } from "@/lib/subscriptions/subscription-data";
import {
  buildBillingEstimate,
  compareDateString,
  firstSelectedWeekday,
  fixedCycleEndDates,
  isValidFixedEndDate,
  isValidFixedStartDate,
} from "@/lib/subscriptions/billing";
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
import { cn, formatINR } from "@/lib/utils";
import { useTenantStore } from "@/store/tenant.store";

type NewSubscriptionFormProps = {
  data: Extract<SubscriptionCreationData, { status: "authenticated" }>;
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
  customerNote: string;
  kitchenNote: string;
};

type ServiceFormState = {
  id: string;
  sourceType: SubscriptionServiceSource;
  serviceDescription: string;
  frequency: SubscriptionFrequency;
  daysOfWeek: number[];
  fulfillmentMode: "delivery" | "pickup" | "dine_in";
  slotId: string;
  requestedTime: string;
  addressId: string;
  planId: string;
  planVariantId: string;
  selectedOptions: Record<string, string[]>;
  items: LineItemFormState[];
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

function localDateString(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, label: event.target.value })} required value={address.label} />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Recipient</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, recipientName: event.target.value })} value={address.recipientName} />
        </label>
      </div>
      <label className="grid gap-1.5">
        <FieldLabel>Address line 1</FieldLabel>
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, line1: event.target.value })} required={required} value={address.line1} />
      </label>
      <label className="grid gap-1.5">
        <FieldLabel>Address line 2</FieldLabel>
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, line2: event.target.value })} value={address.line2} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, landmark: event.target.value })} placeholder="Landmark" value={address.landmark} />
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, city: event.target.value })} placeholder="City" value={address.city} />
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, pincode: event.target.value })} placeholder="Pincode" value={address.pincode} />
      </div>
      <textarea className={textareaClasses("min-h-20")} onChange={(event) => onChange({ ...address, deliveryInstructions: event.target.value })} placeholder="Delivery instructions" value={address.deliveryInstructions} />
    </div>
  );
}

export function NewSubscriptionForm({ data, initialCustomerId = "" }: NewSubscriptionFormProps) {
  const router = useRouter();
  const tenantSettings = useTenantStore((state) => state.settings);
  const sourceOptions = useMemo(() => {
    const options: ComboboxOption[] = [];
    if (data.allowPlanSubscriptions && data.plans.some((plan) => plan.variants.length > 0)) {
      options.push({ label: subscriptionServiceSourceLabel("plan"), value: "plan" });
    }
    if (data.allowProductSubscriptions && data.menuVariants.length > 0) {
      options.push({ label: subscriptionServiceSourceLabel("product"), value: "product" });
    }
    return options;
  }, [data.allowPlanSubscriptions, data.allowProductSubscriptions, data.menuVariants.length, data.plans]);
  const initialSource = (sourceOptions[0]?.value as SubscriptionServiceSource | undefined) ?? "product";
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
  const [service, setService] = useState<ServiceFormState>(() => newService(data, initialSource, tenantSettings.defaultFulfillmentMode));
  const [status, setStatus] = useState<SubscriptionStatus>("active");
  const [startDate, setStartDate] = useState(todayDate);
  const [endDate, setEndDate] = useState("");
  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>("monthly");
  const [priceMode, setPriceMode] = useState<SubscriptionPriceMode>("fixed_cycle_price");
  const [overriddenBaseAmount, setOverriddenBaseAmount] = useState("");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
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

  const customerOptions: ComboboxOption[] = data.customers.map((customer) => ({
    label: `${customer.name} (${customer.phone})`,
    value: customer.id,
  }));
  const addressOptions: ComboboxOption[] = selectedCustomer
    ? selectedCustomer.addresses.map((address) => ({ label: addressLabel(address), value: address.id }))
    : [];
  const serviceAddressOptions: ComboboxOption[] = [
    { label: "Use customer address", value: "customer" },
    ...addressOptions,
  ];
  const categoryOptions: ComboboxOption[] = data.menuCategories.map((category) => ({ label: category.name, value: category.id }));
  const slotOptions: ComboboxOption[] = [
    { label: "No slot", value: "none" },
    ...data.slots.map((slot) => ({ label: `${slot.name} (${slot.startTime}-${slot.endTime})`, value: slot.id })),
  ];
  const perServiceAmount = service.sourceType === "product" ? productServiceValue(data, service) : planServiceValue(data, service);
  const estimateReady = Boolean(startDate && endDate && compareDateString(endDate, startDate) >= 0);
  const billingEstimate = estimateReady
    ? buildBillingEstimate({
        billingCycle,
        daysOfWeek: service.daysOfWeek,
        discountAmount: Number(discountAmount || 0),
        endDate,
        frequency: service.frequency,
        overriddenBaseAmount: overriddenBaseAmount.trim() ? Number(overriddenBaseAmount) : null,
        perServiceAmount,
        priceMode,
        startDate,
        taxRate: Number(taxRate || 0),
      })
    : null;
  const fixedCustomStartInvalid =
    priceMode === "fixed_cycle_price" && !isValidFixedStartDate(service.frequency, service.daysOfWeek, startDate);
  const fixedEndInvalid =
    priceMode === "fixed_cycle_price" && startDate && endDate ? !isValidFixedEndDate(startDate, endDate, billingCycle) : false;

  function selectCustomer(customerId: string) {
    setCustomerMode("existing");
    setSelectedCustomerId(customerId);
    const customer = data.customers.find((candidate) => candidate.id === customerId);
    const defaultAddressId = customer?.addresses.find((address) => address.isDefault)?.id ?? customer?.addresses[0]?.id ?? "";
    setSelectedAddressId(defaultAddressId);
    setAddingAddress(false);
  }

  function addNewCustomer() {
    setCustomerMode("new");
    setSelectedCustomerId("");
    setSelectedAddressId("");
    setAddingAddress(false);
    setNewAddress(addressInitialState);
  }

  function handleSourceChange(sourceType: SubscriptionServiceSource) {
    setService({
      ...newService(data, sourceType, service.fulfillmentMode),
      id: service.id,
      frequency: service.frequency,
      daysOfWeek: service.daysOfWeek,
      fulfillmentMode: service.fulfillmentMode,
      slotId: service.slotId,
      requestedTime: service.requestedTime,
      addressId: service.addressId,
    });
  }

  function updateLine(lineId: string, next: LineItemFormState) {
    setService((current) => ({
      ...current,
      items: current.items.map((item) => (item.id === lineId ? next : item)),
    }));
  }

  function handleLineCategoryChange(item: LineItemFormState, categoryId: string) {
    const menuItem = data.menuItems.find((candidate) => candidate.categoryId === categoryId);
    const variant = menuItem ? defaultVariantFor(data, menuItem.id) : null;
    updateLine(item.id, {
      ...item,
      categoryId,
      menuItemId: menuItem?.id ?? "",
      variantId: variant?.id ?? "",
    });
  }

  function handleLineItemChange(item: LineItemFormState, menuItemId: string) {
    const menuItem = data.menuItems.find((candidate) => candidate.id === menuItemId);
    const variant = defaultVariantFor(data, menuItemId);
    updateLine(item.id, {
      ...item,
      categoryId: menuItem?.categoryId ?? item.categoryId,
      menuItemId,
      variantId: variant?.id ?? "",
    });
  }

  function addLineItem() {
    setService((current) => ({ ...current, items: [...current.items, newLineItem(data)] }));
  }

  function removeLineItem(lineId: string) {
    setService((current) => ({
      ...current,
      items: current.items.length === 1 ? current.items : current.items.filter((item) => item.id !== lineId),
    }));
  }

  function toggleServiceDay(day: number, checked: boolean) {
    const days = checked
      ? Array.from(new Set([...service.daysOfWeek, day])).sort()
      : service.daysOfWeek.filter((value) => value !== day);
    setService((current) => ({ ...current, daysOfWeek: days }));
  }

  function isStartDateDisabled(date: Date) {
    if (priceMode !== "fixed_cycle_price" || service.frequency !== "custom_days") {
      return false;
    }

    const firstDay = firstSelectedWeekday(service.daysOfWeek);
    return firstDay === null || date.getDay() !== firstDay;
  }

  function isEndDateDisabled(date: Date) {
    const candidate = localDateString(date);

    if (!startDate || compareDateString(candidate, startDate) < 0) {
      return true;
    }

    if (priceMode === "fixed_cycle_price") {
      return !isValidFixedEndDate(startDate, candidate, billingCycle);
    }

    return false;
  }

  async function submitSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setFormError(null);

    if (sourceOptions.length === 0) {
      setPending(false);
      setFormError("Enable a subscription feature and add an active plan variant or product first.");
      return;
    }

    if (customerMode === "existing" && !selectedCustomerId) {
      setPending(false);
      setFormError("Select a customer or add a new customer.");
      return;
    }

    if (!endDate) {
      setPending(false);
      setFormError("Select an end date.");
      return;
    }

    if (fixedCustomStartInvalid) {
      setPending(false);
      setFormError("For fixed-cycle custom days, start date must be the first selected weekday.");
      return;
    }

    if (fixedEndInvalid) {
      setPending(false);
      setFormError("For fixed-cycle pricing, end date must complete full billing cycles.");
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
    const serviceBase = {
      serviceDescription: service.serviceDescription,
      frequency: service.frequency,
      daysOfWeek: service.frequency === "custom_days" ? service.daysOfWeek : null,
      fulfillmentMode: service.fulfillmentMode,
      slotId: service.slotId === "none" ? null : service.slotId,
      requestedTime: service.requestedTime || null,
      addressId: service.addressId === "customer" ? null : service.addressId || null,
      newAddress: null,
    };
    const serviceInput: CreateSubscriptionInput["service"] =
      service.sourceType === "plan"
        ? {
            ...serviceBase,
            sourceType: "plan",
            planId: service.planId,
            planVariantId: service.planVariantId,
            selectedOptions: Object.entries(service.selectedOptions).flatMap(([groupId, choiceIds]) =>
              choiceIds.map((choiceId) => ({ groupId, choiceId })),
            ),
          }
        : {
            ...serviceBase,
            sourceType: "product",
            items: service.items.map((item, index) => ({
              categoryId: item.categoryId,
              menuItemId: item.menuItemId,
              variantId: item.variantId,
              quantity: Number(item.quantity || 0),
              customerNote: item.customerNote,
              kitchenNote: item.kitchenNote,
              sortOrder: index,
            })),
          };
    const input: CreateSubscriptionInput = {
      customer: customerInput,
      service: serviceInput,
      status,
      startDate,
      endDate,
      billingCycle,
      priceMode,
      overriddenBaseAmount: overriddenBaseAmount.trim() ? Number(overriddenBaseAmount) : null,
      discountAmount: Number(discountAmount || 0),
      taxRate: Number(taxRate || 0),
      notes,
    };

    try {
      const result = await createSubscription(input);
      toast.success(`Subscription ${result.subscriptionNumber} created.`);
      router.push(`/subscriptions/${result.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Subscription could not be saved.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mx-auto grid w-full max-w-6xl gap-4 py-5 md:py-8" onSubmit={submitSubscription}>
      <div className="flex items-center justify-between gap-3">
        <Button onClick={() => router.push("/subscriptions")} type="button" variant="ghost">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back
        </Button>
        <Button disabled={pending || sourceOptions.length === 0} type="submit">
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          Save subscription
        </Button>
      </div>

      {formError ? <p className="rounded-lg border border-destructive-border bg-destructive/10 p-3 text-sm font-semibold text-destructive">{formError}</p> : null}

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
                onValueChange={selectCustomer}
                options={customerOptions}
                placeholder="Select customer"
                searchPlaceholder="Search customers..."
                value={selectedCustomerId}
              />
            </label>
            {selectedCustomer ? (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <label className="grid gap-1.5">
                    <FieldLabel>Default address</FieldLabel>
                    <Combobox
                      disabled={addingAddress || addressOptions.length === 0}
                      onValueChange={setSelectedAddressId}
                      options={addressOptions}
                      placeholder="Select address"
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
                <input className={inputClasses()} onChange={(event) => setNewCustomerName(event.target.value)} required={customerMode === "new"} value={newCustomerName} />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Phone</FieldLabel>
                <input className={inputClasses()} onChange={(event) => setNewCustomerPhone(event.target.value)} required={customerMode === "new"} value={newCustomerPhone} />
              </label>
            </div>
            <Button onClick={() => setNewCustomerAddressOpen((current) => !current)} type="button" variant="outline">
              {newCustomerAddressOpen ? "Hide address" : "Add address"}
            </Button>
            {newCustomerAddressOpen ? <AddressFields address={newCustomerAddress} onChange={setNewCustomerAddress} required /> : null}
          </div>
        )}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={2} title="Service setup" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <FieldLabel>Source</FieldLabel>
            <Combobox onValueChange={(source) => handleSourceChange(source as SubscriptionServiceSource)} options={sourceOptions} value={service.sourceType} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Frequency</FieldLabel>
            <Combobox onValueChange={(frequency) => setService((current) => ({ ...current, frequency: frequency as SubscriptionFrequency }))} options={[...subscriptionFrequencyOptions]} value={service.frequency} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Fulfillment</FieldLabel>
            <Combobox onValueChange={(fulfillmentMode) => setService((current) => ({ ...current, fulfillmentMode: fulfillmentMode as ServiceFormState["fulfillmentMode"] }))} options={allowedModes} value={service.fulfillmentMode} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Address</FieldLabel>
            <Combobox disabled={customerMode === "new" || serviceAddressOptions.length === 1} onValueChange={(addressId) => setService((current) => ({ ...current, addressId }))} options={serviceAddressOptions} value={service.addressId || "customer"} />
          </label>
        </div>

        {service.sourceType === "plan" ? (
          <PlanServiceFields data={data} service={service} setService={setService} />
        ) : (
          <ProductServiceFields
            addLineItem={addLineItem}
            categoryOptions={categoryOptions}
            data={data}
            handleLineCategoryChange={handleLineCategoryChange}
            handleLineItemChange={handleLineItemChange}
            removeLineItem={removeLineItem}
            service={service}
            updateLine={updateLine}
          />
        )}

        {service.frequency === "custom_days" ? (
          <div className="grid gap-2">
            <FieldLabel>Days of week</FieldLabel>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
              {dayOptions.map((day) => (
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold" key={day.value}>
                  <Checkbox checked={service.daysOfWeek.includes(day.value)} onCheckedChange={(checked) => toggleServiceDay(day.value, checked === true)} />
                  {day.label}
                </label>
              ))}
            </div>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1.5">
            <FieldLabel>Slot</FieldLabel>
            <Combobox onValueChange={(slotId) => setService((current) => ({ ...current, slotId }))} options={slotOptions} value={service.slotId || "none"} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Requested time</FieldLabel>
            <DateTimePicker
              mode="time"
              onChange={(value) => setService((current) => ({ ...current, requestedTime: value.time }))}
              placeholder="Pick time"
              timeOptional
              value={{ date: "", time: service.requestedTime }}
            />
          </label>
          <SummaryPill label="Per-service amount" value={formatINR(perServiceAmount)} />
        </div>
        <textarea className={textareaClasses("min-h-20")} onChange={(event) => setService((current) => ({ ...current, serviceDescription: event.target.value }))} placeholder="Service notes" value={service.serviceDescription} />
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={3} title="Subscription details" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5">
            <FieldLabel>Status</FieldLabel>
            <Combobox onValueChange={(value) => setStatus(value as SubscriptionStatus)} options={[...subscriptionStatusOptions]} value={status} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Billing cycle</FieldLabel>
            <Combobox onValueChange={(value) => setBillingCycle(value as SubscriptionBillingCycle)} options={[...subscriptionBillingCycleOptions]} value={billingCycle} />
          </label>
          <label className="grid gap-1.5 lg:col-span-2">
            <FieldLabel>Pricing mode</FieldLabel>
            <Combobox onValueChange={(value) => setPriceMode(value as SubscriptionPriceMode)} options={[...subscriptionPriceModeOptions]} value={priceMode} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <FieldLabel>Start date</FieldLabel>
            <DateTimePicker
              calendarDisabled={isStartDateDisabled}
              mode="date"
              onChange={(value) => setStartDate(value.date)}
              placeholder="Pick start date"
              value={{ date: startDate, time: "" }}
            />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>End date</FieldLabel>
            <DateTimePicker
              calendarDisabled={isEndDateDisabled}
              mode="date"
              onChange={(value) => setEndDate(value.date)}
              placeholder="Pick end date"
              value={{ date: endDate, time: "" }}
            />
          </label>
        </div>
        {fixedCustomStartInvalid ? (
          <p className="rounded-lg border border-warning-border bg-warning/10 p-3 text-sm font-semibold text-warning">
            Fixed-cycle custom days must start on the first selected weekday.
          </p>
        ) : null}
        {priceMode === "fixed_cycle_price" && startDate ? (
          <p className="text-xs font-semibold text-muted-foreground">
            Valid {billingCycle} end dates include {fixedCycleEndDates(startDate, billingCycle, 4).join(", ")}.
          </p>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={4} title="Billing estimate" />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5">
            <FieldLabel>Override base cost</FieldLabel>
            <input className={inputClasses()} min={0} onChange={(event) => setOverriddenBaseAmount(event.target.value)} placeholder="Use calculated" step="0.01" type="number" value={overriddenBaseAmount} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Discount amount</FieldLabel>
            <input className={inputClasses()} min={0} onChange={(event) => setDiscountAmount(event.target.value)} step="0.01" type="number" value={discountAmount} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Tax %</FieldLabel>
            <input className={inputClasses()} min={0} onChange={(event) => setTaxRate(event.target.value)} step="0.01" type="number" value={taxRate} />
          </label>
        </div>
        <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-96">
          <SummaryRow label="Billing window" value={endDate ? `${startDate} to ${endDate}` : "Select end date"} />
          <SummaryRow label="Scheduled services" value={(billingEstimate?.scheduledServiceCount ?? 0).toLocaleString("en-IN")} />
          <SummaryRow label="Per-service amount" value={formatINR(perServiceAmount)} />
          <SummaryRow label="Calculated base" value={formatINR(billingEstimate?.calculatedBaseAmount ?? 0)} />
          <SummaryRow label="Final base" value={formatINR(billingEstimate?.finalBaseAmount ?? 0)} />
          <SummaryRow label="Discount" value={formatINR(billingEstimate?.discountAmount ?? 0)} />
          <SummaryRow label="Discounted base" value={formatINR(billingEstimate?.discountedBaseAmount ?? 0)} />
          <SummaryRow label="Tax" value={formatINR(billingEstimate?.taxAmount ?? 0)} />
          <SummaryRow label="Effective per service" value={formatINR(billingEstimate?.effectivePerServiceAmount ?? 0)} />
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
            <span>Total</span>
            <span>{formatINR(billingEstimate?.totalAmount ?? 0)}</span>
          </div>
        </div>
        {billingEstimate?.lines.length ? (
          <div className="grid gap-2">
            <p className="text-sm font-bold text-foreground">Billing breakdown</p>
            <div className="grid gap-2">
              {billingEstimate.lines.map((line) => (
                <div className="grid gap-1 rounded-lg border border-border bg-background p-3 text-sm" key={`${line.periodStartDate}-${line.periodEndDate}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-foreground">
                    <span>
                      {line.periodStartDate} to {line.periodEndDate}
                    </span>
                    <Badge variant={line.kind === "cycle" ? "outline" : "warning"}>{line.kind === "cycle" ? "Cycle" : "Remainder"}</Badge>
                  </div>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {line.scheduledServiceCount} services - base {formatINR(line.finalBaseAmount)} - total {formatINR(line.totalAmount)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
        <StepHeading index={5} title="Notes" />
        <textarea className={textareaClasses()} onChange={(event) => setNotes(event.target.value)} placeholder="Internal notes" value={notes} />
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

function ProductServiceFields({
  addLineItem,
  categoryOptions,
  data,
  handleLineCategoryChange,
  handleLineItemChange,
  removeLineItem,
  service,
  updateLine,
}: {
  addLineItem: () => void;
  categoryOptions: ComboboxOption[];
  data: NewSubscriptionFormProps["data"];
  handleLineCategoryChange: (item: LineItemFormState, categoryId: string) => void;
  handleLineItemChange: (item: LineItemFormState, menuItemId: string) => void;
  removeLineItem: (lineId: string) => void;
  service: ServiceFormState;
  updateLine: (lineId: string, next: LineItemFormState) => void;
}) {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-foreground">Recurring items</p>
        <Button onClick={addLineItem} size="sm" type="button" variant="outline">
          <Plus aria-hidden="true" className="size-4" />
          Add item
        </Button>
      </div>
      {service.items.map((item, index) => {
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
              <Button disabled={service.items.length === 1} onClick={() => removeLineItem(item.id)} size="icon" type="button" variant="ghost">
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <label className="grid gap-1.5">
                <FieldLabel>Category</FieldLabel>
                <Combobox onValueChange={(categoryId) => handleLineCategoryChange(item, categoryId)} options={categoryOptions} value={item.categoryId} />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Menu item</FieldLabel>
                <Combobox onValueChange={(menuItemId) => handleLineItemChange(item, menuItemId)} options={itemOptions} searchPlaceholder="Search items..." value={item.menuItemId} />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Variant</FieldLabel>
                <Combobox onValueChange={(variantId) => updateLine(item.id, { ...item, variantId })} options={variantOptions} value={item.variantId} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1.5">
                <FieldLabel>Quantity</FieldLabel>
                <input
                  className={inputClasses()}
                  inputMode="numeric"
                  onChange={(event) => {
                    if (/^\d*$/.test(event.target.value)) {
                      updateLine(item.id, { ...item, quantity: event.target.value });
                    }
                  }}
                  pattern="[0-9]*"
                  required
                  type="text"
                  value={item.quantity}
                />
              </label>
              <SummaryPill label="Line value" value={formatINR(lineItemValue(data, item))} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateLine(item.id, { ...item, customerNote: event.target.value })} placeholder="Customer note" value={item.customerNote} />
              <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateLine(item.id, { ...item, kitchenNote: event.target.value })} placeholder="Kitchen note" value={item.kitchenNote} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PlanServiceFields({
  data,
  service,
  setService,
}: {
  data: NewSubscriptionFormProps["data"];
  service: ServiceFormState;
  setService: React.Dispatch<React.SetStateAction<ServiceFormState>>;
}) {
  const selectedPlan = data.plans.find((plan) => plan.id === service.planId) ?? null;
  const variantOptions: ComboboxOption[] = selectedPlan
    ? selectedPlan.variants.map((variant) => ({
        label: `${variant.name} - ${formatINR(variant.amount)} per service`,
        value: variant.id,
      }))
    : [];

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <FieldLabel>Plan</FieldLabel>
          <Combobox
            onValueChange={(planId) => {
              const plan = data.plans.find((candidate) => candidate.id === planId);
              const variant = plan?.variants.find((candidate) => candidate.isDefault) ?? plan?.variants[0] ?? null;
              setService((current) => ({ ...current, planId, planVariantId: variant?.id ?? "", selectedOptions: {} }));
            }}
            options={data.plans.filter((plan) => plan.variants.length > 0).map((plan) => ({ label: plan.name, value: plan.id }))}
            searchPlaceholder="Search plans..."
            value={service.planId}
          />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Serving variant</FieldLabel>
          <Combobox onValueChange={(planVariantId) => setService((current) => ({ ...current, planVariantId }))} options={variantOptions} value={service.planVariantId} />
        </label>
      </div>
      {selectedPlan?.description ? (
        <p className="rounded-lg border border-border bg-background p-3 text-sm font-semibold text-muted-foreground">
          {selectedPlan.description}
        </p>
      ) : null}
      {selectedPlan?.optionGroups.length ? (
        <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
          <p className="text-sm font-bold text-foreground">Plan choices</p>
          {selectedPlan.optionGroups.map((group) => {
            const maxSelections = group.maxSelections ?? 1;
            const selected = service.selectedOptions[group.id] ?? [];

            return (
              <div className="grid gap-2" key={group.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <FieldLabel>{group.name}</FieldLabel>
                  {group.required ? <Badge variant="warning">Required</Badge> : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.choices.map((choice) => (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold" key={choice.id}>
                      <Checkbox
                        checked={selected.includes(choice.id)}
                        onCheckedChange={(checked) => togglePlanOption(service, setService, group.id, choice.id, checked === true, maxSelections)}
                      />
                      <span>{choice.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function togglePlanOption(
  service: ServiceFormState,
  setService: React.Dispatch<React.SetStateAction<ServiceFormState>>,
  groupId: string,
  choiceId: string,
  checked: boolean,
  maxSelections: number,
) {
  const current = service.selectedOptions[groupId] ?? [];
  const next = checked
    ? maxSelections === 1
      ? [choiceId]
      : Array.from(new Set([...current, choiceId])).slice(0, maxSelections)
    : current.filter((id) => id !== choiceId);
  setService((serviceState) => ({ ...serviceState, selectedOptions: { ...serviceState.selectedOptions, [groupId]: next } }));
}

function SummaryPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid content-center rounded-lg border border-border bg-background px-3 py-2">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      <span className="text-sm font-bold text-foreground">{value}</span>
    </div>
  );
}

function defaultVariantFor(data: NewSubscriptionFormProps["data"], menuItemId: string) {
  const variants = data.menuVariants.filter((variant) => variant.menuItemId === menuItemId);
  return variants.find((variant) => variant.isDefault) ?? variants[0] ?? null;
}

function newLineItem(data: NewSubscriptionFormProps["data"]): LineItemFormState {
  const category = data.menuCategories[0];
  const item = category ? data.menuItems.find((candidate) => candidate.categoryId === category.id) : undefined;
  const variant = item ? defaultVariantFor(data, item.id) : null;

  return {
    id: crypto.randomUUID(),
    categoryId: category?.id ?? "",
    menuItemId: item?.id ?? "",
    variantId: variant?.id ?? "",
    quantity: "1",
    customerNote: "",
    kitchenNote: "",
  };
}

function newService(
  data: NewSubscriptionFormProps["data"],
  sourceType: SubscriptionServiceSource,
  fulfillmentMode: "delivery" | "pickup" | "dine_in",
): ServiceFormState {
  const plan = data.plans.find((candidate) => candidate.variants.length > 0) ?? null;
  const planVariant = plan?.variants.find((variant) => variant.isDefault) ?? plan?.variants[0] ?? null;
  const parsedSourceType = sourceType === "plan" && !plan ? "product" : sourceType;

  return {
    id: crypto.randomUUID(),
    sourceType: parsedSourceType,
    serviceDescription: "",
    frequency: "daily",
    daysOfWeek: [1, 2, 3, 4, 5],
    fulfillmentMode,
    slotId: "none",
    requestedTime: "",
    addressId: "customer",
    planId: plan?.id ?? "",
    planVariantId: planVariant?.id ?? "",
    selectedOptions: {},
    items: [newLineItem(data)],
  };
}

function lineItemValue(data: NewSubscriptionFormProps["data"], item: LineItemFormState) {
  const variant = data.menuVariants.find((candidate) => candidate.id === item.variantId);
  return Number(variant?.price ?? 0) * Number(item.quantity || 0);
}

function productServiceValue(data: NewSubscriptionFormProps["data"], service: ServiceFormState) {
  return service.items.reduce((sum, item) => sum + lineItemValue(data, item), 0);
}

function selectedPlanVariantFor(data: NewSubscriptionFormProps["data"], service: ServiceFormState) {
  const plan = data.plans.find((candidate) => candidate.id === service.planId);
  return plan?.variants.find((variant) => variant.id === service.planVariantId) ?? null;
}

function planServiceValue(data: NewSubscriptionFormProps["data"], service: ServiceFormState) {
  return Number(selectedPlanVariantFor(data, service)?.amount ?? 0);
}
