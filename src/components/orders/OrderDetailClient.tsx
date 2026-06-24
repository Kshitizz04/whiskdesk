"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  refreshOrderAddressSnapshot,
  refreshOrderCustomerSnapshot,
  refreshOrderItemMenuSnapshot,
  updateOrder,
  type UpdateOrderInput,
} from "@/actions/order.actions";
import {
  createPaymentForOrder,
  linkPaymentToOrder,
  movePaymentAllocation,
  unlinkPaymentAllocation,
} from "@/actions/payment-allocation.actions";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { OrderDetail } from "@/lib/orders/order-data";
import {
  fulfillmentModeOptions,
  orderSourceOptions,
  orderStatusOptions,
  type FulfillmentMode,
  type OrderSource,
  type OrderStatus,
} from "@/lib/orders/order-options";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import { formatDate, formatINR } from "@/lib/utils";

type OrderDetailClientProps = {
  order: NonNullable<OrderDetail>;
};

type ItemState = {
  id: string | null;
  categoryId: string;
  customerNote: string;
  discountAmount: string;
  kitchenNote: string;
  menuItemId: string;
  menuItemSnapshot: Record<string, unknown> | null;
  quantity: string;
  selectedOptionsSnapshot: SelectedOptionSnapshot[];
  taxRate: string;
  variantId: string;
};

type SelectedOptionSnapshot = {
  groupName: string;
  optionName: string;
  priceDelta?: string;
};

type PaymentFormState = {
  amount: string;
  allocationAmount: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  status: PaymentStatus;
};

type CustomerSnapshotState = NonNullable<OrderDetail>["customerSnapshot"];
type AddressSnapshotState = NonNullable<OrderDetail>["deliveryAddressSnapshot"];

function itemStateFrom(order: NonNullable<OrderDetail>, item: NonNullable<OrderDetail>["items"][number]): ItemState {
  const menuItem = item.menuItemId ? order.menuItems.find((candidate) => candidate.id === item.menuItemId) : null;

  return {
    id: item.id,
    categoryId: item.categoryId ?? menuItem?.categoryId ?? order.menuCategories[0]?.id ?? "",
    customerNote: item.customerNote ?? "",
    discountAmount: item.discountAmount,
    kitchenNote: item.kitchenNote ?? "",
    menuItemId: item.menuItemId ?? "",
    menuItemSnapshot: item.menuItemSnapshot ?? {
      menuItemId: item.menuItemId,
      variantId: item.variantId,
      itemName: item.itemName,
      variantName: item.variantName,
      categoryName: item.categoryName,
      prepTimeMinutes: menuItem?.prepTimeMinutes ?? null,
    },
    quantity: String(Math.max(1, Math.trunc(Number(item.quantity) || 1))),
    selectedOptionsSnapshot: selectedOptionsFrom(item.selectedOptionsSnapshot),
    taxRate: item.taxRateSnapshot ?? "0",
    variantId: item.variantId ?? "",
  };
}

function newItem(order: NonNullable<OrderDetail>): ItemState {
  const category = order.menuCategories[0];
  const menuItem = category ? order.menuItems.find((item) => item.categoryId === category.id) : null;
  const variant = menuItem ? order.menuVariants.find((candidate) => candidate.menuItemId === menuItem.id) : null;

  return {
    id: null,
    categoryId: category?.id ?? "",
    customerNote: "",
    discountAmount: "0",
    kitchenNote: "",
    menuItemId: menuItem?.id ?? "",
    menuItemSnapshot: {
      menuItemId: menuItem?.id,
      variantId: variant?.id,
      itemName: menuItem?.name ?? "Item",
      variantName: variant?.name,
      categoryName: menuItem?.categoryName,
      prepTimeMinutes: menuItem?.prepTimeMinutes ?? null,
    },
    quantity: "1",
    selectedOptionsSnapshot: [],
    taxRate: "0",
    variantId: variant?.id ?? "",
  };
}

function paymentFormInitial(order: NonNullable<OrderDetail>): PaymentFormState {
  const balance = paymentBalanceFor(order);
  const amount = balance.remainingAmount > 0 ? balance.remainingAmount.toFixed(2) : "0.00";

  return {
    amount,
    allocationAmount: amount,
    method: "upi",
    notes: "",
    paidAt: "",
    status: "successful",
  };
}

function paymentBalanceFor(order: NonNullable<OrderDetail>) {
  const totalAmount = Number(order.totalAmount);
  const allocatedAmount = order.allocations.reduce((sum, allocation) => sum + Number(allocation.amount), 0);

  return {
    allocatedAmount,
    remainingAmount: totalAmount - allocatedAmount,
    totalAmount,
  };
}

function snapshotFor(order: NonNullable<OrderDetail>, item: ItemState) {
  const menuItem = order.menuItems.find((candidate) => candidate.id === item.menuItemId);
  const variant = order.menuVariants.find((candidate) => candidate.id === item.variantId);

  return {
    menuItemId: menuItem?.id,
    variantId: variant?.id,
    itemName: menuItem?.name ?? stringFrom(item.menuItemSnapshot?.itemName) ?? "Item",
    variantName: variant?.name ?? stringFrom(item.menuItemSnapshot?.variantName),
    categoryName: menuItem?.categoryName ?? stringFrom(item.menuItemSnapshot?.categoryName),
    prepTimeMinutes: menuItem?.prepTimeMinutes ?? numberFrom(item.menuItemSnapshot?.prepTimeMinutes),
  };
}

function stringFrom(value: unknown) {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function numberFrom(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function selectedOptionsFrom(value: Record<string, unknown>[] | null): SelectedOptionSnapshot[] {
  return (value ?? []).flatMap((option) => {
    const groupName = stringFrom(option.groupName);
    const optionName = stringFrom(option.optionName);

    if (!groupName || !optionName) {
      return [];
    }

    const priceDelta = stringFrom(option.priceDelta);

    return [{
      groupName,
      optionName,
      ...(priceDelta ? { priceDelta } : {}),
    }];
  });
}

function lineSummaryFor(order: NonNullable<OrderDetail>, item: ItemState) {
  const menuItem = order.menuItems.find((candidate) => candidate.id === item.menuItemId);
  const variant = order.menuVariants.find((candidate) => candidate.id === item.variantId);
  const quantity = wholeQuantity(item.quantity);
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

function orderTotalsFor(order: NonNullable<OrderDetail>, items: ItemState[]) {
  return items.map((item) => lineSummaryFor(order, item)).reduce(
    (sum, item) => ({
      discount: sum.discount + item.discount,
      quantity: sum.quantity + item.quantity,
      subtotal: sum.subtotal + item.gross,
      tax: sum.tax + item.tax,
      total: sum.total + item.total,
    }),
    { discount: 0, quantity: 0, subtotal: 0, tax: 0, total: 0 },
  );
}

function wholeQuantity(value: string) {
  return Math.max(1, Math.trunc(Number(value) || 1));
}

function optionalTime(value: string) {
  const trimmed = value.trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? trimmed : null;
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("91") && digits.length === 12) {
    return digits;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

function addressSnapshotFromOption(address: NonNullable<OrderDetail>["customers"][number]["addresses"][number]): NonNullable<AddressSnapshotState> {
  return {
    id: address.id,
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
  };
}

function addressLabel(address: NonNullable<OrderDetail>["customers"][number]["addresses"][number]) {
  const location = [address.line1, address.city, address.pincode].filter(Boolean).join(", ");
  return location ? `${address.label} - ${location}` : address.label;
}

function optionalString(value: string | null | undefined) {
  return value?.trim() ? value : undefined;
}

function addressPayload(address: AddressSnapshotState): UpdateOrderInput["deliveryAddressSnapshot"] {
  if (!address) {
    return null;
  }

  return {
    id: address.id,
    label: optionalString(address.label) ?? "Home",
    recipientName: optionalString(address.recipientName),
    phone: optionalString(address.phone),
    line1: address.line1,
    line2: optionalString(address.line2),
    landmark: optionalString(address.landmark),
    city: optionalString(address.city),
    state: optionalString(address.state),
    pincode: optionalString(address.pincode),
    deliveryInstructions: optionalString(address.deliveryInstructions),
  };
}

function detailValue(value: unknown, fallback = "Not captured") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-semibold text-foreground">{value}</div>
    </div>
  );
}

function SnapshotPanel({
  action,
  children,
  description,
  disabled,
  title,
}: {
  action?: React.ReactNode;
  children: React.ReactNode;
  description: string;
  disabled?: boolean;
  title: string;
}) {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-foreground">{title}</h3>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">{description}</p>
        </div>
        {disabled ? null : action}
      </div>
      {children}
    </div>
  );
}

export function OrderDetailClient({ order }: OrderDetailClientProps) {
  const router = useRouter();
  const [source, setSource] = useState<OrderSource>(order.source);
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>(order.fulfillmentMode);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [scheduledDate, setScheduledDate] = useState(order.scheduledDate);
  const [slotId, setSlotId] = useState(order.slotId ?? "");
  const [requestedTime, setRequestedTime] = useState(order.requestedTime ?? "");
  const [dineInLabel, setDineInLabel] = useState(order.dineInLabel ?? "");
  const [partySize, setPartySize] = useState(order.partySize ? String(order.partySize) : "");
  const [notes, setNotes] = useState(order.notes ?? "");
  const [internalNotes, setInternalNotes] = useState(order.internalNotes ?? "");
  const [selectedCustomerId, setSelectedCustomerId] = useState(order.customerSnapshot.id);
  const [selectedAddressId, setSelectedAddressId] = useState(order.deliveryAddressSnapshot?.id ?? "");
  const [customerSnapshot, setCustomerSnapshot] = useState<CustomerSnapshotState>(order.customerSnapshot);
  const [addressSnapshot, setAddressSnapshot] = useState<AddressSnapshotState>(order.deliveryAddressSnapshot);
  const [items, setItems] = useState<ItemState[]>(() => order.items.map((item) => itemStateFrom(order, item)));
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(() => paymentFormInitial(order));
  const [linkPaymentId, setLinkPaymentId] = useState(order.availablePayments[0]?.id ?? "");
  const [linkAmount, setLinkAmount] = useState(order.availablePayments[0]?.unallocatedAmount ?? "");
  const [moveAllocationId, setMoveAllocationId] = useState(order.movableAllocations[0]?.id ?? "");
  const [moveAmount, setMoveAmount] = useState(order.movableAllocations[0]?.amount ?? "");
  const [pending, setPending] = useState<string | null>(null);

  const slotOptions: ComboboxOption[] = [
    { label: "No slot", value: "none" },
    ...order.slots.map((slot) => ({ label: `${slot.name} (${slot.startTime}-${slot.endTime})`, value: slot.id })),
  ];
  const customerOptions: ComboboxOption[] = order.customers.map((customer) => ({
    label: `${customer.name} (${customer.phone})`,
    value: customer.id,
  }));
  const selectedCustomer = order.customers.find((customer) => customer.id === selectedCustomerId);
  const addressOptions: ComboboxOption[] = selectedCustomer
    ? selectedCustomer.addresses.map((address) => ({ label: addressLabel(address), value: address.id }))
    : [];
  const paymentMethodComboboxOptions: ComboboxOption[] = paymentMethodOptions.map((option) => ({ ...option }));
  const paymentStatusComboboxOptions: ComboboxOption[] = paymentStatusOptions.map((option) => ({ ...option }));
  const availablePaymentOptions: ComboboxOption[] = order.availablePayments.map((payment) => ({
    label: `${formatINR(payment.unallocatedAmount)} open - ${payment.status}`,
    value: payment.id,
  }));
  const movableAllocationOptions: ComboboxOption[] = order.movableAllocations.map((allocation) => ({
    label: `${formatINR(allocation.amount)} from ${allocation.targetLabel}`,
    value: allocation.id,
  }));
  const orderTotals = orderTotalsFor(order, items);
  const paymentBalance = paymentBalanceFor(order);
  const hasPositivePaymentBalance = paymentBalance.remainingAmount > 0;

  function updateItem(index: number, next: ItemState) {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? next : item)));
  }

  function updateQuantity(index: number, value: string) {
    if (/^\d*$/.test(value)) {
      updateItem(index, { ...items[index], quantity: value });
    }
  }

  function selectCustomer(customerId: string) {
    const customer = order.customers.find((candidate) => candidate.id === customerId);

    if (!customer) {
      return;
    }

    const address = customer.addresses.find((candidate) => candidate.isDefault) ?? customer.addresses[0];

    setSelectedCustomerId(customer.id);
    setCustomerSnapshot({
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      phoneNormalized: customer.phoneNormalized,
    });
    setSelectedAddressId(address?.id ?? "");

    if (address) {
      setAddressSnapshot(addressSnapshotFromOption(address));
    }
  }

  function selectAddress(addressId: string) {
    const address = selectedCustomer?.addresses.find((candidate) => candidate.id === addressId);

    if (!address) {
      return;
    }

    setSelectedAddressId(address.id);
    setAddressSnapshot(addressSnapshotFromOption(address));
  }

  function updateAddressSnapshot(next: Partial<NonNullable<AddressSnapshotState>>) {
    setAddressSnapshot((current) => ({
      id: current?.id,
      label: current?.label ?? "Home",
      line1: current?.line1 ?? "",
      ...current,
      ...next,
    }));
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("order");

    try {
      const input: UpdateOrderInput = {
        id: order.id,
        source,
        fulfillmentMode,
        status,
        scheduledDate,
        slotId: slotId || null,
        requestedTime: optionalTime(requestedTime),
        dineInLabel,
        partySize: partySize ? Number(partySize) : null,
        notes,
        internalNotes,
        customerSnapshot: {
          ...customerSnapshot,
          phoneNormalized: normalizePhone(customerSnapshot.phone),
        },
        deliveryAddressSnapshot: addressPayload(addressSnapshot),
        items: items.map((item) => ({
          id: item.id,
          categoryId: item.categoryId,
          menuItemId: item.menuItemId,
          variantId: item.variantId,
          quantity: wholeQuantity(item.quantity),
          discountAmount: Number(item.discountAmount || 0),
          taxRate: Number(item.taxRate || 0),
          customerNote: item.customerNote,
          kitchenNote: item.kitchenNote,
          menuItemSnapshot: snapshotFor(order, item),
          selectedOptionsSnapshot: item.selectedOptionsSnapshot,
        })),
      };

      await updateOrder(input);
      router.refresh();
      toast.success("Order updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Order could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function refreshCustomerSnapshot() {
    setPending("customer-snapshot");

    try {
      await refreshOrderCustomerSnapshot(order.id);
      router.refresh();
      toast.success("Customer details refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Customer details could not be refreshed.");
    } finally {
      setPending(null);
    }
  }

  async function refreshAddressSnapshot() {
    setPending("address-snapshot");

    try {
      await refreshOrderAddressSnapshot(order.id);
      router.refresh();
      toast.success("Address refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Address could not be refreshed.");
    } finally {
      setPending(null);
    }
  }

  async function refreshItemSnapshot(itemId: string) {
    setPending(`item-${itemId}`);

    try {
      await refreshOrderItemMenuSnapshot(order.id, itemId);
      router.refresh();
      toast.success("Item details refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Item details could not be refreshed.");
    } finally {
      setPending(null);
    }
  }

  async function submitCreatePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("create-payment");

    try {
      const payment = await createPaymentForOrder({
        orderId: order.id,
        amount: paymentForm.amount,
        allocationAmount: paymentForm.allocationAmount,
        method: paymentForm.method,
        notes: paymentForm.notes,
        paidAt: paymentForm.paidAt,
        provider: "",
        providerPaymentId: "",
        status: paymentForm.status,
        upiRef: "",
      });
      router.refresh();
      toast.success("Payment created and linked.");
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
      await linkPaymentToOrder({ amount: linkAmount, orderId: order.id, paymentId: linkPaymentId });
      router.refresh();
      toast.success("Payment linked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be linked.");
    } finally {
      setPending(null);
    }
  }

  async function submitMovePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("move-payment");

    try {
      await movePaymentAllocation({ allocationId: moveAllocationId, amount: moveAmount, orderId: order.id, subscriptionChargeId: null });
      router.refresh();
      toast.success("Allocation moved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Allocation could not be moved.");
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
          <p className="text-sm font-semibold text-muted-foreground">Order details</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">{order.orderNumber}</h1>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href="/orders">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Orders
        </Link>
      </div>

      <Tabs className="grid gap-4" defaultValue="order">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-fit">
          <TabsTrigger value="order">Order</TabsTrigger>
          <TabsTrigger value="customer">Customer</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        <TabsContent value="order">
          <form onSubmit={submitOrder}>
            <FormCard title="Order" description="Edit order details and line items together.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1.5">
                  <FieldLabel>Source</FieldLabel>
                  <Combobox onValueChange={(value) => setSource(value as OrderSource)} options={[...orderSourceOptions]} value={source} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Fulfillment</FieldLabel>
                  <Combobox onValueChange={(value) => setFulfillmentMode(value as FulfillmentMode)} options={[...fulfillmentModeOptions]} value={fulfillmentMode} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Status</FieldLabel>
                  <Combobox onValueChange={(value) => setStatus(value as OrderStatus)} options={[...orderStatusOptions]} value={status} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Scheduled date</FieldLabel>
                  <DateTimePicker
                    mode="date"
                    onChange={(value) => setScheduledDate(value.date)}
                    placeholder="Pick date"
                    value={{ date: scheduledDate, time: "" }}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1.5">
                  <FieldLabel>Slot</FieldLabel>
                  <Combobox
                    onValueChange={(value) => setSlotId(value === "none" ? "" : value)}
                    options={slotOptions}
                    value={slotId || "none"}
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
                  <FieldLabel>Dine-in label</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setDineInLabel(event.target.value)} value={dineInLabel} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Party size</FieldLabel>
                  <input className={inputClasses()} min={1} onChange={(event) => setPartySize(event.target.value)} type="number" value={partySize} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>Customer notes</FieldLabel>
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} value={notes} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Internal notes</FieldLabel>
                  <textarea className={textareaClasses("min-h-20")} onChange={(event) => setInternalNotes(event.target.value)} value={internalNotes} />
                </label>
              </div>

              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">Items</h3>
                  <Button onClick={() => setItems((current) => [...current, newItem(order)])} type="button" variant="outline">
                    <Plus aria-hidden="true" className="size-4" />
                    Add item
                  </Button>
                </div>
                {items.map((item, index) => {
                  const menuOptions: ComboboxOption[] = order.menuItems
                    .filter((menuItem) => menuItem.categoryId === item.categoryId)
                    .map((menuItem) => ({ label: menuItem.name, value: menuItem.id }));
                  const variantOptions: ComboboxOption[] = order.menuVariants
                    .filter((variant) => variant.menuItemId === item.menuItemId)
                    .map((variant) => ({ label: `${variant.name} - ${formatINR(variant.price)}`, value: variant.id }));
                  const categoryOptions: ComboboxOption[] = order.menuCategories.map((category) => ({ label: category.name, value: category.id }));
                  const itemSnapshot = snapshotFor(order, item);
                  const lineSummary = lineSummaryFor(order, item);

                  return (
                    <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={item.id ?? index}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-foreground">Item {index + 1}</p>
                          <Badge className="min-h-5 px-1.5 text-[11px]" variant="outline">{item.id ? "Existing" : "New"}</Badge>
                        </div>
                        <div className="flex gap-2">
                          {item.id ? (
                            <Button disabled={pending === `item-${item.id}`} onClick={() => void refreshItemSnapshot(item.id!)} size="sm" type="button" variant="outline">
                              <RefreshCw aria-hidden="true" className="size-4" />
                              Refresh item details
                            </Button>
                          ) : null}
                          <Button disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} size="icon" type="button" variant="destructive-outline">
                            <Trash2 aria-hidden="true" className="size-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-3 lg:grid-cols-3">
                        <label className="grid gap-1.5">
                          <FieldLabel>Category</FieldLabel>
                          <Combobox
                            onValueChange={(categoryId) => {
                              const menuItem = order.menuItems.find((candidate) => candidate.categoryId === categoryId);
                              const variant = menuItem ? order.menuVariants.find((candidate) => candidate.menuItemId === menuItem.id) : null;
                              updateItem(index, { ...item, categoryId, menuItemId: menuItem?.id ?? "", variantId: variant?.id ?? "" });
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
                              const variant = order.menuVariants.find((candidate) => candidate.menuItemId === menuItemId);
                              updateItem(index, { ...item, menuItemId, variantId: variant?.id ?? "" });
                            }}
                            options={menuOptions}
                            searchPlaceholder="Search items..."
                            value={item.menuItemId}
                          />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Variant</FieldLabel>
                          <Combobox onValueChange={(variantId) => updateItem(index, { ...item, variantId })} options={variantOptions} value={item.variantId} />
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="grid gap-1.5">
                          <FieldLabel>Quantity</FieldLabel>
                          <input
                            className={inputClasses()}
                            inputMode="numeric"
                            min={1}
                            onChange={(event) => updateQuantity(index, event.target.value)}
                            onBlur={() => updateItem(index, { ...item, quantity: String(wholeQuantity(item.quantity)) })}
                            pattern="[0-9]*"
                            required
                            step={1}
                            type="text"
                            value={item.quantity}
                          />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Discount</FieldLabel>
                          <input className={inputClasses()} min={0} onChange={(event) => updateItem(index, { ...item, discountAmount: event.target.value })} step="0.01" type="number" value={item.discountAmount} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Tax %</FieldLabel>
                          <input className={inputClasses()} min={0} onChange={(event) => updateItem(index, { ...item, taxRate: event.target.value })} step="0.01" type="number" value={item.taxRate} />
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="grid gap-1.5">
                          <FieldLabel>Customer note</FieldLabel>
                          <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateItem(index, { ...item, customerNote: event.target.value })} value={item.customerNote} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Kitchen note</FieldLabel>
                          <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateItem(index, { ...item, kitchenNote: event.target.value })} value={item.kitchenNote} />
                        </label>
                      </div>
                      <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-bold text-foreground">Details used for this order</p>
                          <Badge variant="muted">{formatINR(lineSummary.total)}</Badge>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <DetailRow label="Category" value={detailValue(itemSnapshot.categoryName)} />
                          <DetailRow label="Item" value={detailValue(itemSnapshot.itemName)} />
                          <DetailRow label="Variant" value={detailValue(itemSnapshot.variantName)} />
                        </div>
                        <p className="text-xs font-semibold text-muted-foreground">
                          {lineSummary.quantity.toLocaleString("en-IN")} x {formatINR(lineSummary.unitPrice)} - discount {formatINR(lineSummary.discount)} - tax {formatINR(lineSummary.tax)}
                        </p>
                        {item.selectedOptionsSnapshot.length > 0 ? (
                          <p className="text-xs font-semibold text-muted-foreground">
                            {item.selectedOptionsSnapshot.length} selected option{item.selectedOptionsSnapshot.length === 1 ? "" : "s"} kept with this order.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-80">
                <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Items</span><span>{items.length.toLocaleString("en-IN")}</span></p>
                <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Quantity</span><span>{orderTotals.quantity.toLocaleString("en-IN")}</span></p>
                <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Subtotal</span><span>{formatINR(orderTotals.subtotal)}</span></p>
                <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Discount</span><span>{formatINR(orderTotals.discount)}</span></p>
                <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Tax</span><span>{formatINR(orderTotals.tax)}</span></p>
                <p className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground"><span>Total</span><span>{formatINR(orderTotals.total)}</span></p>
                {paymentBalance.allocatedAmount > orderTotals.total ? (
                  <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-700">
                    Current linked payments exceed this edited total by {formatINR(paymentBalance.allocatedAmount - orderTotals.total)}. Saving is allowed; adjust payments or handle refunds separately.
                  </p>
                ) : null}
              </div>

              <div className="flex justify-end">
                <Button disabled={pending === "order"} type="submit">
                  {pending === "order" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
                  Save order
                </Button>
              </div>
            </FormCard>
          </form>
        </TabsContent>

        <TabsContent value="customer">
          <form onSubmit={submitOrder}>
            <FormCard title="Customer" description="Edit the customer and address details stored with this order.">
              <div className="rounded-lg border border-border bg-background p-3">
                <p className="text-sm font-semibold text-muted-foreground">Linked customer record</p>
                <p className="mt-1 font-bold text-foreground">{order.customer.name}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{order.customer.phone}</p>
                <Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/customers/${order.customer.id}`}>
                  View customer <ExternalLink aria-hidden="true" className="size-4" />
                </Link>
              </div>

              <SnapshotPanel
                action={(
                  <Button disabled={pending === "customer-snapshot"} onClick={() => void refreshCustomerSnapshot()} size="sm" type="button" variant="outline">
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Refresh from linked customer
                  </Button>
                )}
                description="Select an existing customer to autofill these order details, or edit the fields directly."
                title="Customer details used for this order"
              >
                <div className="grid gap-3">
                  <label className="grid gap-1.5">
                    <FieldLabel>Autofill from customer</FieldLabel>
                    <Combobox
                      emptyText="No customers found."
                      onValueChange={selectCustomer}
                      options={customerOptions}
                      placeholder="Select customer"
                      searchPlaceholder="Search customers..."
                      value={selectedCustomerId}
                    />
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <FieldLabel>Name</FieldLabel>
                      <input
                        className={inputClasses()}
                        onChange={(event) => setCustomerSnapshot((current) => ({ ...current, name: event.target.value }))}
                        required
                        value={customerSnapshot.name}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <FieldLabel>Phone</FieldLabel>
                      <input
                        className={inputClasses()}
                        onChange={(event) => {
                          const phone = event.target.value;
                          setCustomerSnapshot((current) => ({ ...current, phone, phoneNormalized: normalizePhone(phone) }));
                        }}
                        required
                        value={customerSnapshot.phone}
                      />
                    </label>
                  </div>
                </div>
              </SnapshotPanel>

              <SnapshotPanel
                action={(
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={pending === "address-snapshot"} onClick={() => void refreshAddressSnapshot()} size="sm" type="button" variant="outline">
                      <RefreshCw aria-hidden="true" className="size-4" />
                      Refresh linked address
                    </Button>
                    <Button onClick={() => {
                      setSelectedAddressId("");
                      setAddressSnapshot(null);
                    }} size="sm" type="button" variant="outline">
                      Clear
                    </Button>
                  </div>
                )}
                description="Select a saved address to autofill these order details, or edit the fields directly."
                title="Address details used for this order"
              >
                <div className="grid gap-3">
                  <label className="grid gap-1.5">
                    <FieldLabel>Autofill from saved address</FieldLabel>
                    <Combobox
                      disabled={addressOptions.length === 0}
                      emptyText="No saved addresses for this customer."
                      onValueChange={selectAddress}
                      options={addressOptions}
                      placeholder="Select address"
                      searchPlaceholder="Search addresses..."
                      value={selectedAddressId}
                    />
                  </label>
                  {!addressSnapshot && fulfillmentMode !== "delivery" ? (
                    <p className="rounded-lg border border-border bg-card p-3 text-sm font-semibold text-muted-foreground">
                      No address is stored for this order.
                    </p>
                  ) : (
                    <div className="grid gap-3">
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="grid gap-1.5">
                          <FieldLabel>Label</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ label: event.target.value })} value={addressSnapshot?.label ?? "Home"} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Recipient</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ recipientName: event.target.value })} value={addressSnapshot?.recipientName ?? ""} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Address phone</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ phone: event.target.value })} value={addressSnapshot?.phone ?? ""} />
                        </label>
                      </div>
                      <label className="grid gap-1.5">
                        <FieldLabel>Address line 1</FieldLabel>
                        <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ line1: event.target.value })} required={fulfillmentMode === "delivery"} value={addressSnapshot?.line1 ?? ""} />
                      </label>
                      <label className="grid gap-1.5">
                        <FieldLabel>Address line 2</FieldLabel>
                        <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ line2: event.target.value })} value={addressSnapshot?.line2 ?? ""} />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <label className="grid gap-1.5">
                          <FieldLabel>Landmark</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ landmark: event.target.value })} value={addressSnapshot?.landmark ?? ""} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>City</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ city: event.target.value })} value={addressSnapshot?.city ?? ""} />
                        </label>
                        <label className="grid gap-1.5">
                          <FieldLabel>Pincode</FieldLabel>
                          <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ pincode: event.target.value })} value={addressSnapshot?.pincode ?? ""} />
                        </label>
                      </div>
                      <label className="grid gap-1.5">
                        <FieldLabel>State</FieldLabel>
                        <input className={inputClasses()} onChange={(event) => updateAddressSnapshot({ state: event.target.value })} value={addressSnapshot?.state ?? ""} />
                      </label>
                      <label className="grid gap-1.5">
                        <FieldLabel>Delivery instructions</FieldLabel>
                        <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateAddressSnapshot({ deliveryInstructions: event.target.value })} value={addressSnapshot?.deliveryInstructions ?? ""} />
                      </label>
                    </div>
                  )}
                </div>
              </SnapshotPanel>

              <div className="flex justify-end">
                <Button disabled={pending === "order"} type="submit">
                  {pending === "order" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
                  Save order
                </Button>
              </div>
            </FormCard>
          </form>
        </TabsContent>

        <TabsContent value="payments">
          <FormCard title="Payments">
            <div className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-3">
              <DetailRow label="Order total" value={formatINR(paymentBalance.totalAmount)} />
              <DetailRow label="Allocated from payments" value={formatINR(paymentBalance.allocatedAmount)} />
              <DetailRow
                label={paymentBalance.remainingAmount < 0 ? "Overallocated" : "Remaining balance"}
                value={paymentBalance.remainingAmount < 0 ? formatINR(Math.abs(paymentBalance.remainingAmount)) : formatINR(paymentBalance.remainingAmount)}
              />
              {paymentBalance.remainingAmount < 0 ? (
                <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-700 sm:col-span-3">
                  This order has more payment allocated than its current total. WhiskDesk allows this for tracking; adjust payments here and handle any external refund outside WhiskDesk.
                </p>
              ) : null}
            </div>

            {order.allocations.length === 0 ? <Empty><EmptyTitle>No payments linked</EmptyTitle></Empty> : (
              <div className="grid gap-3">
                {order.allocations.map((allocation) => (
                  <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]" key={allocation.id}>
                    <div>
                      <p className="font-bold text-foreground">{formatINR(allocation.amount)}</p>
                      <p className="text-sm font-semibold text-muted-foreground">{allocation.paymentStatus} - {allocation.paidAt ? formatDate(allocation.paidAt) : "No paid date"}</p>
                    </div>
                    <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href={`/payments/${allocation.paymentId}`}>
                      View
                    </Link>
                    <Button disabled={pending === `unlink-${allocation.id}`} onClick={() => void unlinkAllocation(allocation.id)} type="button" variant="destructive-outline">
                      Unlink
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitCreatePayment}>
              <p className="font-bold text-foreground">Create linked payment</p>
              {!hasPositivePaymentBalance ? (
                <p className="text-sm font-semibold text-muted-foreground">No positive remaining balance is available to allocate.</p>
              ) : null}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="grid gap-1.5">
                  <FieldLabel>Payment amount</FieldLabel>
                  <input className={inputClasses()} disabled={!hasPositivePaymentBalance} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} required step="0.01" type="number" value={paymentForm.amount} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Allocate amount</FieldLabel>
                  <input className={inputClasses()} disabled={!hasPositivePaymentBalance} max={Math.max(0, paymentBalance.remainingAmount)} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, allocationAmount: event.target.value }))} required step="0.01" type="number" value={paymentForm.allocationAmount} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Method</FieldLabel>
                  <Combobox disabled={!hasPositivePaymentBalance} onValueChange={(value) => setPaymentForm((form) => ({ ...form, method: value as PaymentMethod }))} options={paymentMethodComboboxOptions} value={paymentForm.method} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Status</FieldLabel>
                  <Combobox disabled={!hasPositivePaymentBalance} onValueChange={(value) => setPaymentForm((form) => ({ ...form, status: value as PaymentStatus }))} options={paymentStatusComboboxOptions} value={paymentForm.status} />
                </label>
                <Button className="self-end" disabled={pending === "create-payment" || !hasPositivePaymentBalance} type="submit">Create</Button>
              </div>
            </form>

            <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitLinkPayment}>
              <p className="font-bold text-foreground">Link existing unallocated payment</p>
              {order.availablePayments.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No unallocated same-customer payments.</p> : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  <label className="grid gap-1.5">
                    <FieldLabel>Payment</FieldLabel>
                    <Combobox
                      onValueChange={(paymentId) => {
                        setLinkPaymentId(paymentId);
                        const payment = order.availablePayments.find((candidate) => candidate.id === paymentId);
                        setLinkAmount(payment?.unallocatedAmount ?? "");
                      }}
                      options={availablePaymentOptions}
                      searchPlaceholder="Search payments..."
                      value={linkPaymentId}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Amount</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setLinkAmount(event.target.value)} required step="0.01" type="number" value={linkAmount} />
                  </label>
                  <Button className="self-end" disabled={pending === "link-payment" || !linkPaymentId} type="submit">Link</Button>
                </div>
              )}
            </form>

            <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitMovePayment}>
              <p className="font-bold text-foreground">Move allocation to this order</p>
              {order.movableAllocations.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No same-customer allocations can be moved.</p> : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  <label className="grid gap-1.5">
                    <FieldLabel>Allocation</FieldLabel>
                    <Combobox
                      onValueChange={(allocationId) => {
                        setMoveAllocationId(allocationId);
                        const allocation = order.movableAllocations.find((candidate) => candidate.id === allocationId);
                        setMoveAmount(allocation?.amount ?? "");
                      }}
                      options={movableAllocationOptions}
                      searchPlaceholder="Search allocations..."
                      value={moveAllocationId}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <FieldLabel>Amount</FieldLabel>
                    <input className={inputClasses()} min={0} onChange={(event) => setMoveAmount(event.target.value)} required step="0.01" type="number" value={moveAmount} />
                  </label>
                  <Button className="self-end" disabled={pending === "move-payment" || !moveAllocationId} type="submit">Move</Button>
                </div>
              )}
            </form>
          </FormCard>
        </TabsContent>
      </Tabs>
    </section>
  );
}
