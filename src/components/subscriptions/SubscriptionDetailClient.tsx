"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  createPaymentForSubscriptionCharge,
  linkPaymentToSubscriptionCharge,
  unlinkPaymentAllocation,
} from "@/actions/payment-allocation.actions";
import { syncSubscriptionCharges, updateSubscription, type UpdateSubscriptionInput } from "@/actions/subscription.actions";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import { buildBillingEstimate, fixedCycleEndDates } from "@/lib/subscriptions/billing";
import type { SubscriptionCreationData, SubscriptionDetail } from "@/lib/subscriptions/subscription-data";
import {
  subscriptionBillingCycleOptions,
  subscriptionFrequencyOptions,
  subscriptionPriceModeOptions,
  subscriptionServiceSourceOptions,
  subscriptionStatusOptions,
  type SubscriptionBillingCycle,
  type SubscriptionFrequency,
  type SubscriptionPriceMode,
  type SubscriptionServiceSource,
  type SubscriptionStatus,
} from "@/lib/subscriptions/subscription-options";
import { formatDate, formatINR } from "@/lib/utils";

type SubscriptionDetailClientProps = {
  options: Extract<SubscriptionCreationData, { status: "authenticated" }>;
  subscription: NonNullable<SubscriptionDetail>;
};

type ProductItemState = {
  id: string | null;
  categoryId: string;
  customerNote: string;
  kitchenNote: string;
  menuItemId: string;
  quantity: string;
  variantId: string;
};

type ChargePaymentFormState = {
  allocationAmount: string;
  amount: string;
  chargeId: string;
  linkAmount: string;
  paymentId: string;
  method: PaymentMethod;
  paidAt: string;
  status: PaymentStatus;
};

function primaryService(subscription: NonNullable<SubscriptionDetail>) {
  return subscription.services[0] ?? null;
}

function wholeQuantity(value: string) {
  return Math.max(1, Math.trunc(Number(value) || 1));
}

function optionalTime(value: string) {
  const trimmed = value.trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? trimmed : null;
}

function itemStateFrom(options: SubscriptionDetailClientProps["options"], item: NonNullable<SubscriptionDetail>["services"][number]["items"][number]): ProductItemState {
  const menuItem = item.menuItemId ? options.menuItems.find((candidate) => candidate.id === item.menuItemId) : null;

  return {
    id: item.id,
    categoryId: menuItem?.categoryId ?? options.menuCategories[0]?.id ?? "",
    customerNote: item.customerNote ?? "",
    kitchenNote: item.kitchenNote ?? "",
    menuItemId: item.menuItemId ?? "",
    quantity: String(wholeQuantity(item.quantity)),
    variantId: item.variantId ?? "",
  };
}

function newProductItem(options: SubscriptionDetailClientProps["options"]): ProductItemState {
  const category = options.menuCategories[0];
  const menuItem = category ? options.menuItems.find((item) => item.categoryId === category.id) : null;
  const variant = menuItem ? options.menuVariants.find((item) => item.menuItemId === menuItem.id) : null;

  return {
    id: null,
    categoryId: category?.id ?? "",
    customerNote: "",
    kitchenNote: "",
    menuItemId: menuItem?.id ?? "",
    quantity: "1",
    variantId: variant?.id ?? "",
  };
}

function selectedOptionsFromService(service: ReturnType<typeof primaryService>) {
  const selected: Record<string, string[]> = {};

  for (const option of service?.selectedOptionsSnapshot ?? []) {
    selected[option.groupId] = [...(selected[option.groupId] ?? []), option.choiceId];
  }

  return selected;
}

function payableCharges(subscription: NonNullable<SubscriptionDetail>) {
  return subscription.charges.filter((charge) => Number(charge.amount) > 0 && charge.status !== "cancelled");
}

function paymentFormInitial(subscription: NonNullable<SubscriptionDetail>): ChargePaymentFormState {
  const charge = payableCharges(subscription)[0];
  const payment = subscription.availablePayments[0];

  return {
    allocationAmount: charge?.amount ?? "",
    amount: charge?.amount ?? "",
    chargeId: charge?.id ?? "",
    linkAmount: payment?.unallocatedAmount ?? "",
    paymentId: payment?.id ?? "",
    method: "upi",
    paidAt: "",
    status: "successful",
  };
}

function customerAddressLabel(address: SubscriptionDetailClientProps["options"]["customers"][number]["addresses"][number]) {
  const location = [address.line1, address.city, address.pincode].filter(Boolean).join(", ");
  return location ? `${address.label} - ${location}` : address.label;
}

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm font-semibold text-muted-foreground">
      <span>{label}</span>
      <span className="text-right text-foreground">{value}</span>
    </div>
  );
}

function DetailTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-semibold text-foreground">{value}</div>
    </div>
  );
}

export function SubscriptionDetailClient({ options, subscription }: SubscriptionDetailClientProps) {
  const router = useRouter();
  const service = primaryService(subscription);
  const customer = options.customers.find((candidate) => candidate.id === subscription.customerId);
  const [status, setStatus] = useState<SubscriptionStatus>(subscription.status);
  const [startDate, setStartDate] = useState(subscription.startDate);
  const [endDate, setEndDate] = useState(subscription.endDate);
  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>(subscription.billingCycle);
  const [priceMode, setPriceMode] = useState<SubscriptionPriceMode>(subscription.priceMode);
  const [overriddenBaseAmount, setOverriddenBaseAmount] = useState(subscription.overriddenBaseAmount ?? "");
  const [discountAmount, setDiscountAmount] = useState(subscription.discountAmount);
  const [taxRate, setTaxRate] = useState(subscription.taxRateSnapshot ?? "0");
  const [notes, setNotes] = useState(subscription.notes ?? "");
  const initialSource = service?.sourceType ?? (options.allowPlanSubscriptions ? "plan" : "product");
  const [sourceType, setSourceType] = useState<SubscriptionServiceSource>(initialSource);
  const [planId, setPlanId] = useState(service?.planId ?? options.plans[0]?.id ?? "");
  const selectedPlan = options.plans.find((plan) => plan.id === planId) ?? null;
  const [planVariantId, setPlanVariantId] = useState(service?.planVariantId ?? selectedPlan?.variants[0]?.id ?? "");
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>(() => selectedOptionsFromService(service));
  const [frequency, setFrequency] = useState<SubscriptionFrequency>(service?.frequency ?? "daily");
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(service?.daysOfWeek ?? [1, 2, 3, 4, 5]);
  const [fulfillmentMode, setFulfillmentMode] = useState<"delivery" | "pickup" | "dine_in">(service?.fulfillmentMode ?? "delivery");
  const [slotId, setSlotId] = useState(service?.slotId ?? "");
  const [requestedTime, setRequestedTime] = useState(service?.requestedTime ?? "");
  const [addressId, setAddressId] = useState(service?.addressId ?? customer?.addresses.find((address) => address.isDefault)?.id ?? "");
  const [serviceDescription, setServiceDescription] = useState(service?.serviceDescription ?? "");
  const [productItems, setProductItems] = useState<ProductItemState[]>(() =>
    service?.items.length ? service.items.map((item) => itemStateFrom(options, item)) : [newProductItem(options)],
  );
  const [paymentForm, setPaymentForm] = useState<ChargePaymentFormState>(() => paymentFormInitial(subscription));
  const [pending, setPending] = useState<string | null>(null);

  const allowedSourceOptions = subscriptionServiceSourceOptions.filter((option) =>
    option.value === "plan" ? options.allowPlanSubscriptions : options.allowProductSubscriptions,
  );
  const slotOptions: ComboboxOption[] = [
    { label: "No slot", value: "none" },
    ...options.slots.map((slot) => ({ label: `${slot.name} (${slot.startTime}-${slot.endTime})`, value: slot.id })),
  ];
  const addressOptions: ComboboxOption[] = [
    { label: "No address", value: "none" },
    ...(customer?.addresses.map((address) => ({ label: customerAddressLabel(address), value: address.id })) ?? []),
  ];
  const planOptions: ComboboxOption[] = options.plans.map((plan) => ({ label: plan.name, value: plan.id }));
  const planVariantOptions: ComboboxOption[] = selectedPlan?.variants.map((variant) => ({
    label: `${variant.name} - ${formatINR(variant.amount)}`,
    value: variant.id,
  })) ?? [];
  const chargeOptions: ComboboxOption[] = payableCharges(subscription).map((charge) => ({
    label: `${formatDate(charge.periodStartDate)} - ${formatINR(charge.amount)}${charge.chargeType === "adjustment" ? " adjustment" : ""}`,
    value: charge.id,
  }));
  const paymentOptions: ComboboxOption[] = subscription.availablePayments.map((payment) => ({
    label: `${formatINR(payment.unallocatedAmount)} open - ${payment.status}`,
    value: payment.id,
  }));
  const selectedPlanVariant = selectedPlan?.variants.find((variant) => variant.id === planVariantId);
  const productLineSummaries = productItems.map((item) => {
    const menuItem = options.menuItems.find((candidate) => candidate.id === item.menuItemId);
    const variant = options.menuVariants.find((candidate) => candidate.id === item.variantId);
    const quantity = wholeQuantity(item.quantity);
    const unitPrice = Number(variant?.price ?? 0);

    return {
      label: [menuItem?.name, variant?.name].filter(Boolean).join(" - ") || "Select item",
      quantity,
      total: quantity * unitPrice,
      unitPrice,
    };
  });
  const perServiceAmount = sourceType === "plan"
    ? Number(selectedPlanVariant?.amount ?? 0)
    : productLineSummaries.reduce((sum, item) => sum + item.total, 0);
  const billingEstimate = startDate && endDate
    ? buildBillingEstimate({
        billingCycle,
        daysOfWeek: frequency === "custom_days" ? daysOfWeek : [],
        discountAmount: Number(discountAmount || 0),
        endDate,
        frequency,
        overriddenBaseAmount: overriddenBaseAmount.trim() ? Number(overriddenBaseAmount) : null,
        perServiceAmount,
        priceMode,
        startDate,
        taxRate: Number(taxRate || 0),
      })
    : null;
  const chargeTotal = subscription.charges
    .filter((charge) => charge.status !== "cancelled")
    .reduce((sum, charge) => sum + Number(charge.amount), 0);
  const allocatedTotal = subscription.charges.reduce(
    (sum, charge) => sum + charge.allocations.reduce((allocationSum, allocation) => allocationSum + Number(allocation.amount), 0),
    0,
  );
  const balance = chargeTotal - allocatedTotal;
  const adjustmentTotal = subscription.charges
    .filter((charge) => charge.chargeType === "adjustment" && charge.status !== "cancelled")
    .reduce((sum, charge) => sum + Number(charge.amount), 0);

  function toggleOption(groupId: string, choiceId: string, checked: boolean, maxSelections: number) {
    setSelectedOptions((current) => {
      const values = current[groupId] ?? [];
      const next = checked
        ? maxSelections === 1
          ? [choiceId]
          : Array.from(new Set([...values, choiceId])).slice(0, maxSelections)
        : values.filter((id) => id !== choiceId);

      return { ...current, [groupId]: next };
    });
  }

  function toggleDay(day: number, checked: boolean) {
    setDaysOfWeek((current) => checked ? Array.from(new Set([...current, day])).sort() : current.filter((value) => value !== day));
  }

  function updateProductItem(index: number, next: ProductItemState) {
    setProductItems((current) => current.map((item, itemIndex) => itemIndex === index ? next : item));
  }

  function updateQuantity(index: number, value: string) {
    if (/^\d*$/.test(value)) {
      updateProductItem(index, { ...productItems[index], quantity: value });
    }
  }

  async function submitSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("subscription");

    const serviceBase = {
      serviceDescription,
      frequency,
      daysOfWeek: frequency === "custom_days" ? daysOfWeek : null,
      fulfillmentMode,
      slotId: slotId || null,
      requestedTime: optionalTime(requestedTime),
      addressId: addressId || null,
      newAddress: null,
    };
    const input: UpdateSubscriptionInput = {
      id: subscription.id,
      status,
      startDate,
      endDate,
      billingCycle,
      priceMode,
      overriddenBaseAmount: overriddenBaseAmount.trim() ? Number(overriddenBaseAmount) : null,
      discountAmount: Number(discountAmount || 0),
      taxRate: Number(taxRate || 0),
      notes,
      service: sourceType === "plan"
        ? {
            ...serviceBase,
            sourceType: "plan",
            planId,
            planVariantId,
            selectedOptions: Object.entries(selectedOptions).flatMap(([groupId, choiceIds]) =>
              choiceIds.map((choiceId) => ({ groupId, choiceId })),
            ),
          }
        : {
            ...serviceBase,
            sourceType: "product",
            items: productItems.map((item, index) => ({
              categoryId: item.categoryId,
              menuItemId: item.menuItemId,
              variantId: item.variantId,
              quantity: wholeQuantity(item.quantity),
              customerNote: item.customerNote,
              kitchenNote: item.kitchenNote,
              sortOrder: index,
            })),
          },
    };

    try {
      await updateSubscription(input);
      router.refresh();
      toast.success("Subscription updated and billing reconciled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Subscription could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function syncCharges() {
    setPending("sync-charges");

    try {
      await syncSubscriptionCharges(subscription.id);
      router.refresh();
      toast.success("Billing reconciled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Charges could not be synced.");
    } finally {
      setPending(null);
    }
  }

  async function submitCreatePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("create-payment");

    try {
      const payment = await createPaymentForSubscriptionCharge({
        subscriptionChargeId: paymentForm.chargeId,
        amount: paymentForm.amount,
        allocationAmount: paymentForm.allocationAmount,
        method: paymentForm.method,
        notes: "",
        paidAt: paymentForm.paidAt,
        provider: "",
        providerPaymentId: "",
        status: paymentForm.status,
        upiRef: "",
      });
      router.refresh();
      toast.success("Payment created.");
      router.push(`/payments/${payment.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be created.");
    } finally {
      setPending(null);
    }
  }

  async function submitLinkPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("link-payment");

    try {
      await linkPaymentToSubscriptionCharge({
        amount: paymentForm.linkAmount,
        paymentId: paymentForm.paymentId,
        subscriptionChargeId: paymentForm.chargeId,
      });
      router.refresh();
      toast.success("Payment linked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be linked.");
    } finally {
      setPending(null);
    }
  }

  async function unlinkAllocation(allocationId: string) {
    setPending(`unlink-${allocationId}`);

    try {
      await unlinkPaymentAllocation(allocationId);
      router.refresh();
      toast.success("Payment unlinked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be unlinked.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Subscription details</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">{subscription.subscriptionNumber}</h1>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href="/subscriptions">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Subscriptions
        </Link>
      </div>

      <Tabs className="grid gap-4" defaultValue="subscription">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-fit">
          <TabsTrigger value="subscription">Subscription</TabsTrigger>
          <TabsTrigger value="customer">Customer</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
        </TabsList>

        <TabsContent value="subscription">
          <form onSubmit={submitSubscription}>
            <FormCard title="Subscription" description="Edit the contract and primary recurring service. Saving also reconciles future billing.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1.5">
                  <FieldLabel>Status</FieldLabel>
                  <Combobox onValueChange={(value) => setStatus(value as SubscriptionStatus)} options={[...subscriptionStatusOptions]} value={status} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Billing cycle</FieldLabel>
                  <Combobox onValueChange={(value) => setBillingCycle(value as SubscriptionBillingCycle)} options={[...subscriptionBillingCycleOptions]} value={billingCycle} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Pricing mode</FieldLabel>
                  <Combobox onValueChange={(value) => setPriceMode(value as SubscriptionPriceMode)} options={[...subscriptionPriceModeOptions]} value={priceMode} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Service source</FieldLabel>
                  <Combobox onValueChange={(value) => setSourceType(value as SubscriptionServiceSource)} options={allowedSourceOptions} value={sourceType} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1.5">
                  <FieldLabel>Start date</FieldLabel>
                  <DateTimePicker mode="date" onChange={(value) => setStartDate(value.date)} placeholder="Pick start date" value={{ date: startDate, time: "" }} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>End date</FieldLabel>
                  <DateTimePicker mode="date" onChange={(value) => setEndDate(value.date)} placeholder="Pick end date" value={{ date: endDate, time: "" }} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Override base</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setOverriddenBaseAmount(event.target.value)} placeholder="Use calculated" step="0.01" type="number" value={overriddenBaseAmount} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Discount</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setDiscountAmount(event.target.value)} step="0.01" type="number" value={discountAmount} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <label className="grid gap-1.5">
                  <FieldLabel>Tax %</FieldLabel>
                  <input className={inputClasses()} min={0} onChange={(event) => setTaxRate(event.target.value)} step="0.01" type="number" value={taxRate} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Notes</FieldLabel>
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} value={notes} />
                </label>
              </div>

              <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                <h3 className="font-bold text-foreground">Primary service</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="grid gap-1.5">
                    <FieldLabel>Frequency</FieldLabel>
                    <Combobox onValueChange={(value) => setFrequency(value as SubscriptionFrequency)} options={[...subscriptionFrequencyOptions]} value={frequency} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Fulfillment</FieldLabel>
                    <Combobox
                      onValueChange={(value) => setFulfillmentMode(value as "delivery" | "pickup" | "dine_in")}
                      options={[
                        { label: "Delivery", value: "delivery" },
                        { label: "Pickup", value: "pickup" },
                        { label: "Dine in", value: "dine_in" },
                      ]}
                      value={fulfillmentMode}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Slot</FieldLabel>
                    <Combobox onValueChange={(value) => setSlotId(value === "none" ? "" : value)} options={slotOptions} value={slotId || "none"} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Requested time</FieldLabel>
                    <DateTimePicker mode="time" onChange={(value) => setRequestedTime(value.time)} placeholder="Pick time" timeOptional value={{ date: "", time: requestedTime }} />
                  </label>
                </div>
                <label className="grid gap-1.5">
                  <FieldLabel>Address</FieldLabel>
                  <Combobox onValueChange={(value) => setAddressId(value === "none" ? "" : value)} options={addressOptions} value={addressId || "none"} />
                </label>
                {frequency === "custom_days" ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
                    {[0, 1, 2, 3, 4, 5, 6].map((day) => (
                      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold" key={day}>
                        <input checked={daysOfWeek.includes(day)} onChange={(event) => toggleDay(day, event.target.checked)} type="checkbox" />
                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]}
                      </label>
                    ))}
                  </div>
                ) : null}
                <label className="grid gap-1.5">
                  <FieldLabel>Service description</FieldLabel>
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => setServiceDescription(event.target.value)} value={serviceDescription} />
                </label>

                {sourceType === "plan" ? (
                  <div className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1.5">
                        <FieldLabel>Plan</FieldLabel>
                        <Combobox
                          onValueChange={(value) => {
                            const nextPlan = options.plans.find((plan) => plan.id === value);
                            setPlanId(value);
                            setPlanVariantId(nextPlan?.variants.find((variant) => variant.isDefault)?.id ?? nextPlan?.variants[0]?.id ?? "");
                            setSelectedOptions({});
                          }}
                          options={planOptions}
                          searchPlaceholder="Search plans..."
                          value={planId}
                        />
                      </label>
                      <label className="grid gap-1.5">
                        <FieldLabel>Plan variant</FieldLabel>
                        <Combobox onValueChange={setPlanVariantId} options={planVariantOptions} value={planVariantId} />
                      </label>
                    </div>
                    {selectedPlan?.optionGroups.map((group) => (
                      <div className="grid gap-2" key={group.id}>
                        <FieldLabel>{group.name}</FieldLabel>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {group.choices.map((choice) => (
                            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold" key={choice.id}>
                              <input
                                checked={(selectedOptions[group.id] ?? []).includes(choice.id)}
                                onChange={(event) => toggleOption(group.id, choice.id, event.target.checked, group.maxSelections ?? 1)}
                                type="checkbox"
                              />
                              {choice.label}
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-foreground">Recurring items</p>
                      <Button onClick={() => setProductItems((current) => [...current, newProductItem(options)])} type="button" variant="outline">
                        <Plus aria-hidden="true" className="size-4" />
                        Add item
                      </Button>
                    </div>
                    {productItems.map((item, index) => {
                      const categoryOptions: ComboboxOption[] = options.menuCategories.map((category) => ({ label: category.name, value: category.id }));
                      const menuItemOptions: ComboboxOption[] = options.menuItems
                        .filter((candidate) => candidate.categoryId === item.categoryId)
                        .map((menuItem) => ({ label: menuItem.name, value: menuItem.id }));
                      const variantOptions: ComboboxOption[] = options.menuVariants
                        .filter((candidate) => candidate.menuItemId === item.menuItemId)
                        .map((variant) => ({ label: `${variant.name} - ${formatINR(variant.price)}`, value: variant.id }));
                      const line = productLineSummaries[index];

                      return (
                        <div className="grid gap-3 rounded-lg border border-border bg-card p-3" key={item.id ?? index}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-foreground">Item {index + 1}</p>
                            <Badge variant="muted">{formatINR(line.total)}</Badge>
                          </div>
                          <div className="grid gap-3 lg:grid-cols-3">
                            <label className="grid gap-1.5">
                              <FieldLabel>Category</FieldLabel>
                              <Combobox
                                onValueChange={(categoryId) => {
                                  const menuItem = options.menuItems.find((candidate) => candidate.categoryId === categoryId);
                                  const variant = menuItem ? options.menuVariants.find((candidate) => candidate.menuItemId === menuItem.id) : null;
                                  updateProductItem(index, { ...item, categoryId, menuItemId: menuItem?.id ?? "", variantId: variant?.id ?? "" });
                                }}
                                options={categoryOptions}
                                searchPlaceholder="Search categories..."
                                value={item.categoryId}
                              />
                            </label>
                            <label className="grid gap-1.5">
                              <FieldLabel>Menu item</FieldLabel>
                              <Combobox
                                onValueChange={(menuItemId) => {
                                  const variant = options.menuVariants.find((candidate) => candidate.menuItemId === menuItemId);
                                  updateProductItem(index, { ...item, menuItemId, variantId: variant?.id ?? "" });
                                }}
                                options={menuItemOptions}
                                searchPlaceholder="Search items..."
                                value={item.menuItemId}
                              />
                            </label>
                            <label className="grid gap-1.5">
                              <FieldLabel>Variant</FieldLabel>
                              <Combobox onValueChange={(variantId) => updateProductItem(index, { ...item, variantId })} options={variantOptions} value={item.variantId} />
                            </label>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
                            <label className="grid gap-1.5">
                              <FieldLabel>Quantity</FieldLabel>
                              <input
                                className={inputClasses()}
                                inputMode="numeric"
                                min={1}
                                onBlur={() => updateProductItem(index, { ...item, quantity: String(wholeQuantity(item.quantity)) })}
                                onChange={(event) => updateQuantity(index, event.target.value)}
                                pattern="[0-9]*"
                                required
                                step={1}
                                type="text"
                                value={item.quantity}
                              />
                            </label>
                            <label className="grid gap-1.5">
                              <FieldLabel>Customer note</FieldLabel>
                              <input className={inputClasses()} onChange={(event) => updateProductItem(index, { ...item, customerNote: event.target.value })} value={item.customerNote} />
                            </label>
                            <label className="grid gap-1.5">
                              <FieldLabel>Kitchen note</FieldLabel>
                              <input className={inputClasses()} onChange={(event) => updateProductItem(index, { ...item, kitchenNote: event.target.value })} value={item.kitchenNote} />
                            </label>
                            <Button className="self-end" disabled={productItems.length === 1} onClick={() => setProductItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} size="icon" type="button" variant="destructive-outline">
                              <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-96">
                <SummaryRow label="Billing window" value={`${startDate} to ${endDate}`} />
                <SummaryRow label="Scheduled services" value={(billingEstimate?.scheduledServiceCount ?? 0).toLocaleString("en-IN")} />
                <SummaryRow label="Per-service amount" value={formatINR(perServiceAmount)} />
                <SummaryRow label="Calculated base" value={formatINR(billingEstimate?.calculatedBaseAmount ?? 0)} />
                <SummaryRow label="Final base" value={formatINR(billingEstimate?.finalBaseAmount ?? 0)} />
                <SummaryRow label="Discount" value={formatINR(billingEstimate?.discountAmount ?? 0)} />
                <SummaryRow label="Tax" value={formatINR(billingEstimate?.taxAmount ?? 0)} />
                <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                  <span>Total</span>
                  <span>{formatINR(billingEstimate?.totalAmount ?? 0)}</span>
                </div>
              </div>
              {priceMode === "fixed_cycle_price" && startDate ? (
                <p className="text-xs font-semibold text-muted-foreground">
                  Valid {billingCycle} end dates include {fixedCycleEndDates(startDate, billingCycle, 4).join(", ")}.
                </p>
              ) : null}

              <div className="flex justify-end">
                <Button disabled={pending === "subscription"} type="submit">
                  {pending === "subscription" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
                  Save subscription
                </Button>
              </div>
            </FormCard>
          </form>
        </TabsContent>

        <TabsContent value="customer">
          <FormCard title="Customer">
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="font-bold text-foreground">{subscription.customer.name}</p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">{subscription.customer.phone}</p>
              {subscription.customer.whatsappPhone ? <p className="mt-1 text-sm font-semibold text-muted-foreground">WhatsApp: {subscription.customer.whatsappPhone}</p> : null}
              <Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/customers/${subscription.customer.id}`}>
                View customer <ExternalLink aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </FormCard>
        </TabsContent>

        <TabsContent value="billing">
          <FormCard title="Billing" description="Past and paid charges are preserved. Future unpaid charges are reconciled from the latest contract.">
            <div className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-4">
              <DetailTile label="Contract total" value={formatINR(subscription.totalAmount)} />
              <DetailTile label="Charge total" value={formatINR(chargeTotal)} />
              <DetailTile label="Allocated" value={formatINR(allocatedTotal)} />
              <DetailTile label={balance < 0 ? "Credit" : "Remaining"} value={formatINR(Math.abs(balance))} />
              {adjustmentTotal !== 0 ? (
                <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-700 sm:col-span-4">
                  Adjustments total {formatINR(adjustmentTotal)}. Positive adjustments are extra amount due; negative adjustments track credit/refund.
                </p>
              ) : null}
            </div>

            <div className="flex justify-end">
              <Button disabled={pending === "sync-charges"} onClick={() => void syncCharges()} type="button" variant="outline">
                {pending === "sync-charges" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
                Reconcile billing
              </Button>
            </div>
            {subscription.charges.length === 0 ? <Empty><EmptyTitle>No charges synced</EmptyTitle></Empty> : (
              <div className="grid gap-3">
                {subscription.charges.map((charge) => (
                  <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={charge.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-foreground">{formatINR(charge.amount)}</p>
                          <Badge variant={charge.chargeType === "adjustment" ? "warning" : "outline"}>{charge.chargeType}</Badge>
                        </div>
                        <p className="text-sm font-semibold text-muted-foreground">{formatDate(charge.periodStartDate)} to {formatDate(charge.periodEndDate)}</p>
                        {charge.notes ? <p className="text-xs font-semibold text-muted-foreground">{charge.notes}</p> : null}
                      </div>
                      <Badge variant={charge.status === "paid" ? "success" : charge.status === "partial" ? "warning" : "outline"}>{charge.status}</Badge>
                    </div>
                    {charge.allocations.length > 0 ? (
                      <div className="grid gap-2">
                        {charge.allocations.map((allocation) => (
                          <div className="grid gap-2 rounded-lg border border-border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]" key={allocation.id}>
                            <div>
                              <p className="font-bold text-foreground">{formatINR(allocation.amount)}</p>
                              <p className="text-sm font-semibold text-muted-foreground">{allocation.paymentStatus}</p>
                            </div>
                            <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href={`/payments/${allocation.paymentId}`}>
                              View payment
                            </Link>
                            <Button disabled={pending === `unlink-${allocation.id}`} onClick={() => void unlinkAllocation(allocation.id)} type="button" variant="destructive-outline">
                              Unlink
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitCreatePayment}>
              <p className="font-bold text-foreground">Create payment for charge</p>
              {chargeOptions.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No positive charges are available for payment.</p> : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="grid gap-1.5">
                    <FieldLabel>Charge</FieldLabel>
                    <Combobox
                      onValueChange={(chargeId) => {
                        const charge = subscription.charges.find((candidate) => candidate.id === chargeId);
                        setPaymentForm((form) => ({ ...form, chargeId, amount: charge?.amount ?? "", allocationAmount: charge?.amount ?? "" }));
                      }}
                      options={chargeOptions}
                      value={paymentForm.chargeId}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Payment amount</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} required step="0.01" type="number" value={paymentForm.amount} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Allocation</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, allocationAmount: event.target.value }))} required step="0.01" type="number" value={paymentForm.allocationAmount} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Method</FieldLabel>
                    <Combobox onValueChange={(value) => setPaymentForm((form) => ({ ...form, method: value as PaymentMethod }))} options={[...paymentMethodOptions]} value={paymentForm.method} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Status</FieldLabel>
                    <Combobox onValueChange={(value) => setPaymentForm((form) => ({ ...form, status: value as PaymentStatus }))} options={[...paymentStatusOptions]} value={paymentForm.status} />
                  </label>
                </div>
              )}
              <Button disabled={pending === "create-payment" || !paymentForm.chargeId || chargeOptions.length === 0} type="submit">Create linked payment</Button>
            </form>

            <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitLinkPayment}>
              <p className="font-bold text-foreground">Link existing payment to charge</p>
              {subscription.availablePayments.length === 0 || chargeOptions.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No unallocated payments or payable charges available.</p> : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto]">
                  <label className="grid gap-1.5">
                    <FieldLabel>Charge</FieldLabel>
                    <Combobox onValueChange={(chargeId) => setPaymentForm((form) => ({ ...form, chargeId }))} options={chargeOptions} value={paymentForm.chargeId} />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Payment</FieldLabel>
                    <Combobox
                      onValueChange={(paymentId) => {
                        const payment = subscription.availablePayments.find((candidate) => candidate.id === paymentId);
                        setPaymentForm((form) => ({ ...form, paymentId, linkAmount: payment?.unallocatedAmount ?? "" }));
                      }}
                      options={paymentOptions}
                      value={paymentForm.paymentId}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Amount</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, linkAmount: event.target.value }))} required step="0.01" type="number" value={paymentForm.linkAmount} />
                  </label>
                  <Button className="self-end" disabled={pending === "link-payment" || !paymentForm.chargeId || !paymentForm.paymentId} type="submit">Link</Button>
                </div>
              )}
            </form>
          </FormCard>
        </TabsContent>
      </Tabs>

      {subscription.services.length > 1 ? (
        <FormCard title="Additional services">
          <div className="grid gap-2">
            {subscription.services.slice(1).map((extraService) => (
              <div className="rounded-lg border border-border bg-background p-3" key={extraService.id}>
                <p className="font-bold text-foreground">{extraService.serviceName}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{extraService.sourceType} - {extraService.frequency}</p>
              </div>
            ))}
          </div>
        </FormCard>
      ) : null}
    </section>
  );
}
