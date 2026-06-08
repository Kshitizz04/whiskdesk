"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { FieldLabel, FormCard, inputClasses, parseJsonField, textareaClasses } from "@/components/detail/FormControls";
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
  menuItemSnapshotJson: string;
  quantity: string;
  selectedOptionsJson: string;
  taxRate: string;
  variantId: string;
};

type PaymentFormState = {
  amount: string;
  allocationAmount: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  status: PaymentStatus;
};

function jsonText(value: unknown) {
  return JSON.stringify(value ?? null, null, 2);
}

function itemStateFrom(order: NonNullable<OrderDetail>, item: NonNullable<OrderDetail>["items"][number]): ItemState {
  const menuItem = item.menuItemId ? order.menuItems.find((candidate) => candidate.id === item.menuItemId) : null;

  return {
    id: item.id,
    categoryId: item.categoryId ?? menuItem?.categoryId ?? order.menuCategories[0]?.id ?? "",
    customerNote: item.customerNote ?? "",
    discountAmount: item.discountAmount,
    kitchenNote: item.kitchenNote ?? "",
    menuItemId: item.menuItemId ?? "",
    menuItemSnapshotJson: jsonText(item.menuItemSnapshot ?? {
      menuItemId: item.menuItemId,
      variantId: item.variantId,
      itemName: item.itemName,
      variantName: item.variantName,
      categoryName: item.categoryName,
    }),
    quantity: String(Number(item.quantity)),
    selectedOptionsJson: jsonText(item.selectedOptionsSnapshot ?? []),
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
    menuItemSnapshotJson: jsonText({
      menuItemId: menuItem?.id,
      variantId: variant?.id,
      itemName: menuItem?.name ?? "Item",
      variantName: variant?.name,
      categoryName: menuItem?.categoryName,
    }),
    quantity: "1",
    selectedOptionsJson: "[]",
    taxRate: "0",
    variantId: variant?.id ?? "",
  };
}

function paymentFormInitial(order: NonNullable<OrderDetail>): PaymentFormState {
  return {
    amount: order.totalAmount,
    allocationAmount: order.totalAmount,
    method: "upi",
    notes: "",
    paidAt: "",
    status: "successful",
  };
}

function snapshotFor(order: NonNullable<OrderDetail>, item: ItemState) {
  const menuItem = order.menuItems.find((candidate) => candidate.id === item.menuItemId);
  const variant = order.menuVariants.find((candidate) => candidate.id === item.variantId);

  return {
    menuItemId: menuItem?.id,
    variantId: variant?.id,
    itemName: menuItem?.name ?? "Item",
    variantName: variant?.name,
    categoryName: menuItem?.categoryName,
  };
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
  const [customerSnapshotJson, setCustomerSnapshotJson] = useState(jsonText(order.customerSnapshot));
  const [addressSnapshotJson, setAddressSnapshotJson] = useState(jsonText(order.deliveryAddressSnapshot));
  const [items, setItems] = useState<ItemState[]>(() => order.items.map((item) => itemStateFrom(order, item)));
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(() => paymentFormInitial(order));
  const [linkPaymentId, setLinkPaymentId] = useState(order.availablePayments[0]?.id ?? "");
  const [linkAmount, setLinkAmount] = useState(order.availablePayments[0]?.unallocatedAmount ?? "");
  const [moveAllocationId, setMoveAllocationId] = useState(order.movableAllocations[0]?.id ?? "");
  const [moveAmount, setMoveAmount] = useState(order.movableAllocations[0]?.amount ?? "");
  const [pending, setPending] = useState<string | null>(null);

  function updateItem(index: number, next: ItemState) {
    setItems((current) => current.map((item, itemIndex) => (itemIndex === index ? next : item)));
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
        requestedTime: requestedTime || null,
        dineInLabel,
        partySize: partySize ? Number(partySize) : null,
        notes,
        internalNotes,
        customerSnapshot: parseJsonField<UpdateOrderInput["customerSnapshot"]>(
          customerSnapshotJson,
          order.customerSnapshot,
          "Customer snapshot",
        ),
        deliveryAddressSnapshot: parseJsonField<UpdateOrderInput["deliveryAddressSnapshot"]>(
          addressSnapshotJson,
          null,
          "Delivery address snapshot",
        ),
        items: items.map((item) => ({
          id: item.id,
          categoryId: item.categoryId,
          menuItemId: item.menuItemId,
          variantId: item.variantId,
          quantity: Number(item.quantity || 0),
          discountAmount: Number(item.discountAmount || 0),
          taxRate: Number(item.taxRate || 0),
          customerNote: item.customerNote,
          kitchenNote: item.kitchenNote,
          menuItemSnapshot: parseJsonField(item.menuItemSnapshotJson, snapshotFor(order, item), "Menu item snapshot"),
          selectedOptionsSnapshot: parseJsonField(item.selectedOptionsJson, [], "Selected options snapshot"),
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
      toast.success("Customer snapshot refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Snapshot could not be refreshed.");
    } finally {
      setPending(null);
    }
  }

  async function refreshAddressSnapshot() {
    setPending("address-snapshot");

    try {
      await refreshOrderAddressSnapshot(order.id);
      router.refresh();
      toast.success("Address snapshot refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Snapshot could not be refreshed.");
    } finally {
      setPending(null);
    }
  }

  async function refreshItemSnapshot(itemId: string) {
    setPending(`item-${itemId}`);

    try {
      await refreshOrderItemMenuSnapshot(order.id, itemId);
      router.refresh();
      toast.success("Item snapshot refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Snapshot could not be refreshed.");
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

      <form onSubmit={submitOrder}>
        <FormCard title="Order" description="Edit order details, snapshots, and line items together.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select className={inputClasses()} onChange={(event) => setSource(event.target.value as OrderSource)} value={source}>
              {orderSourceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setFulfillmentMode(event.target.value as FulfillmentMode)} value={fulfillmentMode}>
              {fulfillmentModeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setStatus(event.target.value as OrderStatus)} value={status}>
              {orderStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <input className={inputClasses()} onChange={(event) => setScheduledDate(event.target.value)} required type="date" value={scheduledDate} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select className={inputClasses()} onChange={(event) => setSlotId(event.target.value)} value={slotId}>
              <option value="">No slot</option>
              {order.slots.map((slot) => <option key={slot.id} value={slot.id}>{slot.name} ({slot.startTime}-{slot.endTime})</option>)}
            </select>
            <input className={inputClasses()} onChange={(event) => setRequestedTime(event.target.value)} type="time" value={requestedTime} />
            <input className={inputClasses()} onChange={(event) => setDineInLabel(event.target.value)} placeholder="Dine-in label" value={dineInLabel} />
            <input className={inputClasses()} min={1} onChange={(event) => setPartySize(event.target.value)} placeholder="Party size" type="number" value={partySize} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} placeholder="Customer notes" value={notes} />
            <textarea className={textareaClasses("min-h-20")} onChange={(event) => setInternalNotes(event.target.value)} placeholder="Internal notes" value={internalNotes} />
          </div>

          <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel>Customer snapshot</FieldLabel>
              <Button disabled={pending === "customer-snapshot"} onClick={() => void refreshCustomerSnapshot()} size="sm" type="button" variant="outline">
                <RefreshCw aria-hidden="true" className="size-4" />
                Refresh
              </Button>
            </div>
            <textarea className={textareaClasses()} onChange={(event) => setCustomerSnapshotJson(event.target.value)} value={customerSnapshotJson} />
          </div>

          <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FieldLabel>Delivery address snapshot</FieldLabel>
              <Button disabled={pending === "address-snapshot"} onClick={() => void refreshAddressSnapshot()} size="sm" type="button" variant="outline">
                <RefreshCw aria-hidden="true" className="size-4" />
                Refresh
              </Button>
            </div>
            <textarea className={textareaClasses()} onChange={(event) => setAddressSnapshotJson(event.target.value)} value={addressSnapshotJson} />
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
              const menuOptions = order.menuItems.filter((menuItem) => menuItem.categoryId === item.categoryId);
              const variantOptions = order.menuVariants.filter((variant) => variant.menuItemId === item.menuItemId);

              return (
                <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={item.id ?? index}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-foreground">Item {index + 1}</p>
                    <div className="flex gap-2">
                      {item.id ? (
                        <Button disabled={pending === `item-${item.id}`} onClick={() => void refreshItemSnapshot(item.id!)} size="sm" type="button" variant="outline">
                          <RefreshCw aria-hidden="true" className="size-4" />
                          Snapshot
                        </Button>
                      ) : null}
                      <Button disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} size="icon" type="button" variant="destructive-outline">
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-3">
                    <select className={inputClasses()} onChange={(event) => {
                      const categoryId = event.target.value;
                      const menuItem = order.menuItems.find((candidate) => candidate.categoryId === categoryId);
                      const variant = menuItem ? order.menuVariants.find((candidate) => candidate.menuItemId === menuItem.id) : null;
                      updateItem(index, { ...item, categoryId, menuItemId: menuItem?.id ?? "", variantId: variant?.id ?? "" });
                    }} value={item.categoryId}>
                      {order.menuCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </select>
                    <select className={inputClasses()} onChange={(event) => {
                      const menuItemId = event.target.value;
                      const variant = order.menuVariants.find((candidate) => candidate.menuItemId === menuItemId);
                      updateItem(index, { ...item, menuItemId, variantId: variant?.id ?? "" });
                    }} value={item.menuItemId}>
                      {menuOptions.map((menuItem) => <option key={menuItem.id} value={menuItem.id}>{menuItem.name}</option>)}
                    </select>
                    <select className={inputClasses()} onChange={(event) => updateItem(index, { ...item, variantId: event.target.value })} value={item.variantId}>
                      {variantOptions.map((variant) => <option key={variant.id} value={variant.id}>{variant.name} - {formatINR(variant.price)}</option>)}
                    </select>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <input className={inputClasses()} min={0} onChange={(event) => updateItem(index, { ...item, quantity: event.target.value })} required step="0.001" type="number" value={item.quantity} />
                    <input className={inputClasses()} min={0} onChange={(event) => updateItem(index, { ...item, discountAmount: event.target.value })} step="0.01" type="number" value={item.discountAmount} />
                    <input className={inputClasses()} min={0} onChange={(event) => updateItem(index, { ...item, taxRate: event.target.value })} step="0.01" type="number" value={item.taxRate} />
                    <Badge variant="outline">{item.id ? "Existing" : "New"}</Badge>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateItem(index, { ...item, customerNote: event.target.value })} placeholder="Customer note" value={item.customerNote} />
                    <textarea className={textareaClasses("min-h-20")} onChange={(event) => updateItem(index, { ...item, kitchenNote: event.target.value })} placeholder="Kitchen note" value={item.kitchenNote} />
                  </div>
                  <textarea className={textareaClasses("font-mono text-xs")} onChange={(event) => updateItem(index, { ...item, menuItemSnapshotJson: event.target.value })} value={item.menuItemSnapshotJson} />
                  <textarea className={textareaClasses("font-mono text-xs")} onChange={(event) => updateItem(index, { ...item, selectedOptionsJson: event.target.value })} value={item.selectedOptionsJson} />
                </div>
              );
            })}
          </div>

          <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:ml-auto sm:min-w-80">
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Subtotal</span><span>{formatINR(order.subtotalAmount)}</span></p>
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Discount</span><span>{formatINR(order.discountAmount)}</span></p>
            <p className="flex justify-between text-sm font-semibold text-muted-foreground"><span>Tax</span><span>{formatINR(order.taxAmount)}</span></p>
            <p className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground"><span>Total</span><span>{formatINR(order.totalAmount)}</span></p>
          </div>

          <div className="flex justify-end">
            <Button disabled={pending === "order"} type="submit">
              {pending === "order" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
              Save order
            </Button>
          </div>
        </FormCard>
      </form>

      <FormCard title="Customer">
        <div className="rounded-lg border border-border bg-background p-3">
          <p className="font-bold text-foreground">{order.customer.name}</p>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">{order.customer.phone}</p>
          <Link className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/customers/${order.customer.id}`}>
            View customer <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </FormCard>

      <FormCard title="Payments">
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} required step="0.01" type="number" value={paymentForm.amount} />
            <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, allocationAmount: event.target.value }))} required step="0.01" type="number" value={paymentForm.allocationAmount} />
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, method: event.target.value as PaymentMethod }))} value={paymentForm.method}>
              {paymentMethodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, status: event.target.value as PaymentStatus }))} value={paymentForm.status}>
              {paymentStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <Button disabled={pending === "create-payment"} type="submit">Create</Button>
          </div>
        </form>

        <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitLinkPayment}>
          <p className="font-bold text-foreground">Link existing unallocated payment</p>
          {order.availablePayments.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No unallocated same-customer payments.</p> : (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
              <select className={inputClasses()} onChange={(event) => {
                setLinkPaymentId(event.target.value);
                const payment = order.availablePayments.find((candidate) => candidate.id === event.target.value);
                setLinkAmount(payment?.unallocatedAmount ?? "");
              }} value={linkPaymentId}>
                {order.availablePayments.map((payment) => <option key={payment.id} value={payment.id}>{formatINR(payment.unallocatedAmount)} open - {payment.status}</option>)}
              </select>
              <input className={inputClasses()} min={0} onChange={(event) => setLinkAmount(event.target.value)} required step="0.01" type="number" value={linkAmount} />
              <Button disabled={pending === "link-payment" || !linkPaymentId} type="submit">Link</Button>
            </div>
          )}
        </form>

        <form className="grid gap-3 rounded-lg border border-border bg-background p-3" onSubmit={submitMovePayment}>
          <p className="font-bold text-foreground">Move allocation to this order</p>
          {order.movableAllocations.length === 0 ? <p className="text-sm font-semibold text-muted-foreground">No same-customer allocations can be moved.</p> : (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
              <select className={inputClasses()} onChange={(event) => {
                setMoveAllocationId(event.target.value);
                const allocation = order.movableAllocations.find((candidate) => candidate.id === event.target.value);
                setMoveAmount(allocation?.amount ?? "");
              }} value={moveAllocationId}>
                {order.movableAllocations.map((allocation) => <option key={allocation.id} value={allocation.id}>{formatINR(allocation.amount)} from {allocation.targetLabel}</option>)}
              </select>
              <input className={inputClasses()} min={0} onChange={(event) => setMoveAmount(event.target.value)} required step="0.01" type="number" value={moveAmount} />
              <Button disabled={pending === "move-payment" || !moveAllocationId} type="submit">Move</Button>
            </div>
          )}
        </form>
      </FormCard>
    </section>
  );
}
