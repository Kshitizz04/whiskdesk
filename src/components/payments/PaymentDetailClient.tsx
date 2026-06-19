"use client";

import { ArrowLeft, ExternalLink, Loader2, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  linkPaymentToOrder,
  linkPaymentToSubscriptionCharge,
  movePaymentAllocation,
  unlinkPaymentAllocation,
  updatePaymentAllocation,
} from "@/actions/payment-allocation.actions";
import { updatePayment, type UpdatePaymentInput } from "@/actions/payment.actions";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { DateTimePicker, type DateTimeValue } from "@/components/ui/date-time-picker";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import type { PaymentDetail } from "@/lib/payments/payment-data";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import { formatINR } from "@/lib/utils";

type PaymentDetailClientProps = {
  payment: NonNullable<PaymentDetail>;
};

type LinkTarget = "order" | "subscriptionCharge";

function dateTimeValue(value: Date | null): DateTimeValue {
  if (!value) {
    return { date: "", time: "" };
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? { date: "", time: "" }
    : {
        date: date.toISOString().slice(0, 10),
        time: date.toISOString().slice(11, 16),
      };
}

function paidAtInput(value: DateTimeValue) {
  return value.date ? `${value.date}T${value.time || "00:00"}` : "";
}

function targetHref(allocation: PaymentDetailClientProps["payment"]["allocations"][number]) {
  if (allocation.orderId) {
    return `/orders/${allocation.orderId}`;
  }

  return allocation.subscriptionId ? `/subscriptions/${allocation.subscriptionId}` : "/subscriptions";
}

function DetailTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-bold text-foreground">{value}</div>
    </div>
  );
}

function balanceForTarget(options: ComboboxOption[], targetId: string) {
  return options.some((option) => option.value === targetId);
}

export function PaymentDetailClient({ payment }: PaymentDetailClientProps) {
  const router = useRouter();
  const [amount, setAmount] = useState(payment.amount);
  const [customerId, setCustomerId] = useState(payment.customerId);
  const [method, setMethod] = useState<PaymentMethod>(payment.method);
  const [status, setStatus] = useState<PaymentStatus>(payment.status);
  const [paidAt, setPaidAt] = useState<DateTimeValue>(() => dateTimeValue(payment.paidAt));
  const [upiRef, setUpiRef] = useState(payment.upiRef ?? "");
  const [provider, setProvider] = useState(payment.provider ?? "");
  const [providerPaymentId, setProviderPaymentId] = useState(payment.providerPaymentId ?? "");
  const [notes, setNotes] = useState(payment.notes ?? "");
  const [linkTarget, setLinkTarget] = useState<LinkTarget>(payment.availableOrders.length > 0 ? "order" : "subscriptionCharge");
  const [linkTargetId, setLinkTargetId] = useState(payment.availableOrders[0]?.id ?? payment.availableSubscriptionCharges[0]?.id ?? "");
  const [linkAmount, setLinkAmount] = useState(payment.unallocatedAmount);
  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});
  const [allocationAmounts, setAllocationAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(payment.allocations.map((allocation) => [allocation.id, allocation.amount])),
  );
  const [pending, setPending] = useState<string | null>(null);
  const hasAllocations = payment.allocations.length > 0;
  const allocatedAmount = Number(payment.allocatedAmount);
  const editedBalance = Number(amount || 0) - allocatedAmount;
  const savedBalance = Number(payment.unallocatedAmount);
  const customerOptions: ComboboxOption[] = payment.customerOptions.map((customer) => ({
    label: `${customer.label} (${customer.phone})`,
    value: customer.id,
  }));
  const orderOptions: ComboboxOption[] = payment.availableOrders.map((order) => ({
    label: `${order.orderNumber} (${formatINR(order.remainingAmount)} open)`,
    value: order.id,
  }));
  const chargeOptions: ComboboxOption[] = payment.availableSubscriptionCharges.map((charge) => ({
    label: `${charge.subscriptionNumber} ${charge.periodStartDate} (${formatINR(charge.remainingAmount)} open)`,
    value: charge.id,
  }));
  const activeLinkOptions = linkTarget === "order" ? orderOptions : chargeOptions;
  const allMoveOptions: ComboboxOption[] = [
    ...orderOptions.map((option) => ({ ...option, label: `Order: ${option.label}`, value: `order:${option.value}` })),
    ...chargeOptions.map((option) => ({ ...option, label: `Subscription: ${option.label}`, value: `charge:${option.value}` })),
  ];

  function targetRemaining(target: LinkTarget, targetId: string) {
    return target === "order"
      ? Number(payment.availableOrders.find((order) => order.id === targetId)?.remainingAmount ?? 0)
      : Number(payment.availableSubscriptionCharges.find((charge) => charge.id === targetId)?.remainingAmount ?? 0);
  }

  function selectLinkTarget(target: LinkTarget) {
    const options = target === "order" ? payment.availableOrders : payment.availableSubscriptionCharges;
    const targetId = options[0]?.id ?? "";

    setLinkTarget(target);
    setLinkTargetId(targetId);
    setLinkAmount(Math.min(savedBalance, targetRemaining(target, targetId)).toFixed(2));
  }

  function selectLinkTargetId(targetId: string) {
    setLinkTargetId(targetId);
    setLinkAmount(Math.min(savedBalance, targetRemaining(linkTarget, targetId)).toFixed(2));
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("payment");

    const input: UpdatePaymentInput = {
      id: payment.id,
      amount,
      customerId,
      method,
      notes,
      paidAt: paidAtInput(paidAt),
      provider,
      providerPaymentId,
      status,
      upiRef,
    };

    try {
      await updatePayment(input);
      router.refresh();
      toast.success("Payment updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function submitLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("link");

    try {
      if (linkTarget === "order") {
        await linkPaymentToOrder({ amount: linkAmount, orderId: linkTargetId, paymentId: payment.id });
      } else {
        await linkPaymentToSubscriptionCharge({ amount: linkAmount, paymentId: payment.id, subscriptionChargeId: linkTargetId });
      }

      router.refresh();
      toast.success("Payment linked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be linked.");
    } finally {
      setPending(null);
    }
  }

  async function saveAllocation(allocationId: string) {
    setPending(`allocation-${allocationId}`);

    try {
      await updatePaymentAllocation({ allocationId, amount: allocationAmounts[allocationId] });
      router.refresh();
      toast.success("Allocation updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Allocation could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function moveAllocation(allocationId: string) {
    const target = moveTargets[allocationId];

    if (!target) {
      toast.error("Select a target first.");
      return;
    }

    setPending(`move-${allocationId}`);

    try {
      const [type, id] = target.split(":");
      await movePaymentAllocation({
        allocationId,
        amount: allocationAmounts[allocationId],
        orderId: type === "order" ? id : null,
        subscriptionChargeId: type === "charge" ? id : null,
      });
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
      toast.success("Allocation unlinked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Allocation could not be unlinked.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Payment details</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold tracking-normal">{formatINR(payment.amount)}</h1>
            <Badge variant={payment.status === "successful" ? "success" : payment.status === "failed" ? "destructive" : "outline"}>{payment.status}</Badge>
          </div>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href="/payments">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Payments
        </Link>
      </div>

      <form onSubmit={submitPayment}>
        <FormCard title="Payment" description="Edit payment details. Customer can only change before allocations are linked.">
          <div className="grid gap-3 sm:grid-cols-3">
            <DetailTile label="Payment amount" value={formatINR(Number(amount || 0))} />
            <DetailTile label="Allocated" value={formatINR(allocatedAmount)} />
            <DetailTile label={editedBalance < 0 ? "Overallocated" : "Available after save"} value={formatINR(Math.abs(editedBalance))} />
          </div>
          {editedBalance < 0 ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-700">
              Payment amount cannot be saved below the allocation total. Reduce or unlink allocations first.
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1.5">
              <FieldLabel>Amount</FieldLabel>
              <input className={inputClasses()} min={0.01} onChange={(event) => setAmount(event.target.value)} required step="0.01" type="number" value={amount} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Customer</FieldLabel>
              <Combobox disabled={hasAllocations} onValueChange={setCustomerId} options={customerOptions} searchPlaceholder="Search customers..." value={customerId} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Method</FieldLabel>
              <Combobox onValueChange={(value) => setMethod(value as PaymentMethod)} options={[...paymentMethodOptions]} value={method} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Status</FieldLabel>
              <Combobox onValueChange={(value) => setStatus(value as PaymentStatus)} options={[...paymentStatusOptions]} value={status} />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1.5">
              <FieldLabel>Paid at</FieldLabel>
              <DateTimePicker mode="date-time" onChange={setPaidAt} placeholder="Pick payment time" timeOptional value={paidAt} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>UPI reference</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setUpiRef(event.target.value)} value={upiRef} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Provider</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setProvider(event.target.value)} value={provider} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Provider payment ID</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setProviderPaymentId(event.target.value)} value={providerPaymentId} />
            </label>
          </div>
          <label className="grid gap-1.5">
            <FieldLabel>Notes</FieldLabel>
            <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} value={notes} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3">
            <div>
              <p className="font-bold text-foreground">{payment.customer.name}</p>
              <p className="text-sm font-semibold text-muted-foreground">{payment.customer.phone}</p>
            </div>
            <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary" href={`/customers/${payment.customer.id}`}>
              View customer <ExternalLink aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div className="flex justify-end">
            <Button disabled={pending === "payment" || editedBalance < 0} type="submit">
              {pending === "payment" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
              Save payment
            </Button>
          </div>
        </FormCard>
      </form>

      <form onSubmit={submitLink}>
        <FormCard title="Link balance" description="Use the saved unallocated balance against an order or subscription charge.">
          <div className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-2">
            <DetailTile label="Saved unallocated balance" value={formatINR(savedBalance)} />
            <DetailTile label="Available targets" value={(orderOptions.length + chargeOptions.length).toLocaleString("en-IN")} />
          </div>
          {savedBalance <= 0 ? <p className="text-sm font-semibold text-muted-foreground">No unallocated balance is available.</p> : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1.5">
                <FieldLabel>Target type</FieldLabel>
                <Combobox
                  onValueChange={(value) => selectLinkTarget(value as LinkTarget)}
                  options={[
                    { label: "Order", value: "order", disabled: orderOptions.length === 0 },
                    { label: "Subscription charge", value: "subscriptionCharge", disabled: chargeOptions.length === 0 },
                  ]}
                  value={linkTarget}
                />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Target</FieldLabel>
                <Combobox emptyText="No available targets." onValueChange={selectLinkTargetId} options={activeLinkOptions} searchPlaceholder="Search targets..." value={balanceForTarget(activeLinkOptions, linkTargetId) ? linkTargetId : ""} />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Allocation amount</FieldLabel>
                <input className={inputClasses()} max={payment.unallocatedAmount} min={0.01} onChange={(event) => setLinkAmount(event.target.value)} required step="0.01" type="number" value={linkAmount} />
              </label>
              <Button className="self-end" disabled={pending === "link" || !linkTargetId || activeLinkOptions.length === 0} type="submit">
                {pending === "link" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
                Link payment
              </Button>
            </div>
          )}
        </FormCard>
      </form>

      <FormCard title="Allocations" description="Adjust, move, or unlink the payment amounts assigned to operational records.">
        {payment.allocations.length === 0 ? <Empty><EmptyTitle>No allocations linked</EmptyTitle></Empty> : (
          <div className="grid gap-3">
            {payment.allocations.map((allocation) => (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={allocation.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-foreground">{allocation.targetLabel}</p>
                      <Badge variant="muted">{allocation.targetType === "order" ? "Order" : "Subscription"}</Badge>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{allocation.targetStatus} - target {formatINR(allocation.targetAmount)}</p>
                  </div>
                  <Badge variant="outline">{formatINR(allocation.amount)}</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <label className="grid gap-1.5">
                    <FieldLabel>Allocated amount</FieldLabel>
                    <input className={inputClasses()} min={0.01} onChange={(event) => setAllocationAmounts((values) => ({ ...values, [allocation.id]: event.target.value }))} step="0.01" type="number" value={allocationAmounts[allocation.id] ?? allocation.amount} />
                  </label>
                  <Button className="self-end" disabled={pending === `allocation-${allocation.id}`} onClick={() => void saveAllocation(allocation.id)} type="button" variant="outline">
                    Save amount
                  </Button>
                  <Button className="self-end" disabled={pending === `unlink-${allocation.id}`} onClick={() => void unlinkAllocation(allocation.id)} type="button" variant="destructive-outline">
                    <Trash2 aria-hidden="true" className="size-4" />
                    Unlink
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <label className="grid gap-1.5">
                    <FieldLabel>Move allocation</FieldLabel>
                    <Combobox
                      emptyText="No available targets."
                      onValueChange={(value) => setMoveTargets((values) => ({ ...values, [allocation.id]: value }))}
                      options={allMoveOptions}
                      placeholder="Select target"
                      searchPlaceholder="Search targets..."
                      value={moveTargets[allocation.id] ?? ""}
                    />
                  </label>
                  <Button className="self-end" disabled={pending === `move-${allocation.id}` || !moveTargets[allocation.id]} onClick={() => void moveAllocation(allocation.id)} type="button" variant="outline">
                    Move
                  </Button>
                  <Link className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href={targetHref(allocation)}>
                    View <ExternalLink aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </FormCard>
    </section>
  );
}
