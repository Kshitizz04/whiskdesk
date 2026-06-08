"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  createPaymentForSubscriptionCharge,
  linkPaymentToSubscriptionCharge,
  unlinkPaymentAllocation,
} from "@/actions/payment-allocation.actions";
import { syncSubscriptionCharges, updateSubscription, type UpdateSubscriptionInput } from "@/actions/subscription.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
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
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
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

function itemStateFrom(options: SubscriptionDetailClientProps["options"], item: NonNullable<SubscriptionDetail>["services"][number]["items"][number]): ProductItemState {
  const menuItem = item.menuItemId ? options.menuItems.find((candidate) => candidate.id === item.menuItemId) : null;

  return {
    id: item.id,
    categoryId: menuItem?.categoryId ?? options.menuCategories[0]?.id ?? "",
    customerNote: item.customerNote ?? "",
    kitchenNote: item.kitchenNote ?? "",
    menuItemId: item.menuItemId ?? "",
    quantity: String(Number(item.quantity)),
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

function paymentFormInitial(subscription: NonNullable<SubscriptionDetail>): ChargePaymentFormState {
  const charge = subscription.charges[0];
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

  async function submitSubscription(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("subscription");

    const serviceBase = {
      serviceDescription,
      frequency,
      daysOfWeek: frequency === "custom_days" ? daysOfWeek : null,
      fulfillmentMode,
      slotId: slotId || null,
      requestedTime: requestedTime || null,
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
              quantity: Number(item.quantity || 0),
              customerNote: item.customerNote,
              kitchenNote: item.kitchenNote,
              sortOrder: index,
            })),
          },
    };

    try {
      await updateSubscription(input);
      router.refresh();
      toast.success("Subscription updated.");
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
      toast.success("Charges synced.");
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

      <form onSubmit={submitSubscription}>
        <FormCard title="Contract" description="Edit subscription contract and the primary service.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select className={inputClasses()} onChange={(event) => setStatus(event.target.value as SubscriptionStatus)} value={status}>
              {subscriptionStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setBillingCycle(event.target.value as SubscriptionBillingCycle)} value={billingCycle}>
              {subscriptionBillingCycleOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setPriceMode(event.target.value as SubscriptionPriceMode)} value={priceMode}>
              {subscriptionPriceModeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setSourceType(event.target.value as SubscriptionServiceSource)} value={sourceType}>
              {subscriptionServiceSourceOptions
                .filter((option) => option.value === "plan" ? options.allowPlanSubscriptions : options.allowProductSubscriptions)
                .map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputClasses()} onChange={(event) => setStartDate(event.target.value)} required type="date" value={startDate} />
            <input className={inputClasses()} onChange={(event) => setEndDate(event.target.value)} required type="date" value={endDate} />
            <input className={inputClasses()} min={0} onChange={(event) => setOverriddenBaseAmount(event.target.value)} placeholder="Override base" step="0.01" type="number" value={overriddenBaseAmount} />
            <input className={inputClasses()} min={0} onChange={(event) => setDiscountAmount(event.target.value)} placeholder="Discount" step="0.01" type="number" value={discountAmount} />
          </div>
          <input className={inputClasses()} min={0} onChange={(event) => setTaxRate(event.target.value)} placeholder="Tax %" step="0.01" type="number" value={taxRate} />
          <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} placeholder="Notes" value={notes} />

          <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
            <h3 className="font-bold text-foreground">Primary service</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <select className={inputClasses()} onChange={(event) => setFrequency(event.target.value as SubscriptionFrequency)} value={frequency}>
                {subscriptionFrequencyOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <select className={inputClasses()} onChange={(event) => setFulfillmentMode(event.target.value as "delivery" | "pickup" | "dine_in")} value={fulfillmentMode}>
                <option value="delivery">Delivery</option>
                <option value="pickup">Pickup</option>
                <option value="dine_in">Dine in</option>
              </select>
              <select className={inputClasses()} onChange={(event) => setSlotId(event.target.value)} value={slotId}>
                <option value="">No slot</option>
                {options.slots.map((slot) => <option key={slot.id} value={slot.id}>{slot.name} ({slot.startTime}-{slot.endTime})</option>)}
              </select>
              <input className={inputClasses()} onChange={(event) => setRequestedTime(event.target.value)} type="time" value={requestedTime} />
            </div>
            <select className={inputClasses()} onChange={(event) => setAddressId(event.target.value)} value={addressId}>
              <option value="">No address</option>
              {customer?.addresses.map((address) => <option key={address.id} value={address.id}>{address.label} - {address.line1}</option>)}
            </select>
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
            <textarea className={textareaClasses("min-h-20")} onChange={(event) => setServiceDescription(event.target.value)} placeholder="Service description" value={serviceDescription} />

            {sourceType === "plan" ? (
              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select className={inputClasses()} onChange={(event) => {
                    const nextPlan = options.plans.find((plan) => plan.id === event.target.value);
                    setPlanId(event.target.value);
                    setPlanVariantId(nextPlan?.variants[0]?.id ?? "");
                    setSelectedOptions({});
                  }} value={planId}>
                    {options.plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}
                  </select>
                  <select className={inputClasses()} onChange={(event) => setPlanVariantId(event.target.value)} value={planVariantId}>
                    {selectedPlan?.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name} - {formatINR(variant.amount)}</option>)}
                  </select>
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
                  const menuItems = options.menuItems.filter((candidate) => candidate.categoryId === item.categoryId);
                  const variants = options.menuVariants.filter((candidate) => candidate.menuItemId === item.menuItemId);

                  return (
                    <div className="grid gap-3 rounded-lg border border-border bg-card p-3" key={item.id ?? index}>
                      <div className="grid gap-3 lg:grid-cols-3">
                        <select className={inputClasses()} onChange={(event) => {
                          const categoryId = event.target.value;
                          const menuItem = options.menuItems.find((candidate) => candidate.categoryId === categoryId);
                          const variant = menuItem ? options.menuVariants.find((candidate) => candidate.menuItemId === menuItem.id) : null;
                          updateProductItem(index, { ...item, categoryId, menuItemId: menuItem?.id ?? "", variantId: variant?.id ?? "" });
                        }} value={item.categoryId}>
                          {options.menuCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                        </select>
                        <select className={inputClasses()} onChange={(event) => {
                          const menuItemId = event.target.value;
                          const variant = options.menuVariants.find((candidate) => candidate.menuItemId === menuItemId);
                          updateProductItem(index, { ...item, menuItemId, variantId: variant?.id ?? "" });
                        }} value={item.menuItemId}>
                          {menuItems.map((menuItem) => <option key={menuItem.id} value={menuItem.id}>{menuItem.name}</option>)}
                        </select>
                        <select className={inputClasses()} onChange={(event) => updateProductItem(index, { ...item, variantId: event.target.value })} value={item.variantId}>
                          {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.name} - {formatINR(variant.price)}</option>)}
                        </select>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
                        <input className={inputClasses()} min={1} onChange={(event) => updateProductItem(index, { ...item, quantity: event.target.value })} required type="number" value={item.quantity} />
                        <input className={inputClasses()} onChange={(event) => updateProductItem(index, { ...item, customerNote: event.target.value })} placeholder="Customer note" value={item.customerNote} />
                        <input className={inputClasses()} onChange={(event) => updateProductItem(index, { ...item, kitchenNote: event.target.value })} placeholder="Kitchen note" value={item.kitchenNote} />
                        <Button disabled={productItems.length === 1} onClick={() => setProductItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} size="icon" type="button" variant="destructive-outline">
                          <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-80">
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Scheduled services</span><span>{subscription.scheduledServiceCount}</span></p>
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Final base</span><span>{formatINR(subscription.finalBaseAmount)}</span></p>
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Tax</span><span>{formatINR(subscription.taxAmount)}</span></p>
            <p className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground"><span>Total</span><span>{formatINR(subscription.totalAmount)}</span></p>
          </div>
          <div className="flex justify-end">
            <Button disabled={pending === "subscription"} type="submit">
              {pending === "subscription" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
              Save subscription
            </Button>
          </div>
        </FormCard>
      </form>

      <FormCard title="Customer">
        <div className="rounded-lg border border-border bg-background p-3">
          <p className="font-bold text-foreground">{subscription.customer.name}</p>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">{subscription.customer.phone}</p>
          <Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/customers/${subscription.customer.id}`}>
            View customer <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </FormCard>

      <FormCard title="Charges">
        <div className="flex justify-end">
          <Button disabled={pending === "sync-charges"} onClick={() => void syncCharges()} type="button" variant="outline">
            {pending === "sync-charges" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
            Sync charges
          </Button>
        </div>
        {subscription.charges.length === 0 ? <Empty><EmptyTitle>No charges synced</EmptyTitle></Empty> : (
          <div className="grid gap-3">
            {subscription.charges.map((charge) => (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={charge.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-foreground">{formatINR(charge.amount)}</p>
                    <p className="text-sm font-semibold text-muted-foreground">{formatDate(charge.periodStartDate)} to {formatDate(charge.periodEndDate)}</p>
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select className={inputClasses()} onChange={(event) => {
              const charge = subscription.charges.find((candidate) => candidate.id === event.target.value);
              setPaymentForm((form) => ({ ...form, chargeId: event.target.value, amount: charge?.amount ?? "", allocationAmount: charge?.amount ?? "" }));
            }} value={paymentForm.chargeId}>
              {subscription.charges.map((charge) => <option key={charge.id} value={charge.id}>{formatDate(charge.periodStartDate)} - {formatINR(charge.amount)}</option>)}
            </select>
            <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} placeholder="Payment amount" required step="0.01" type="number" value={paymentForm.amount} />
            <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, allocationAmount: event.target.value }))} placeholder="Allocation" required step="0.01" type="number" value={paymentForm.allocationAmount} />
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, method: event.target.value as PaymentMethod }))} value={paymentForm.method}>
              {paymentMethodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, status: event.target.value as PaymentStatus }))} value={paymentForm.status}>
              {paymentStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </div>
          <Button disabled={pending === "create-payment" || !paymentForm.chargeId} type="submit">Create linked payment</Button>
        </form>

        <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitLinkPayment}>
          <p className="font-bold text-foreground">Link existing payment to charge</p>
          {subscription.availablePayments.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No unallocated payments available.</p> : (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto]">
              <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, chargeId: event.target.value }))} value={paymentForm.chargeId}>
                {subscription.charges.map((charge) => <option key={charge.id} value={charge.id}>{formatDate(charge.periodStartDate)} - {formatINR(charge.amount)}</option>)}
              </select>
              <select className={inputClasses()} onChange={(event) => {
                const payment = subscription.availablePayments.find((candidate) => candidate.id === event.target.value);
                setPaymentForm((form) => ({ ...form, paymentId: event.target.value, linkAmount: payment?.unallocatedAmount ?? "" }));
              }} value={paymentForm.paymentId}>
                {subscription.availablePayments.map((payment) => <option key={payment.id} value={payment.id}>{formatINR(payment.unallocatedAmount)} open - {payment.status}</option>)}
              </select>
              <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, linkAmount: event.target.value }))} required step="0.01" type="number" value={paymentForm.linkAmount} />
              <Button disabled={pending === "link-payment" || !paymentForm.chargeId || !paymentForm.paymentId} type="submit">Link</Button>
            </div>
          )}
        </form>
      </FormCard>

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

