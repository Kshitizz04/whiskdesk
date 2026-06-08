"use client";

import { ArrowLeft, ExternalLink, Loader2, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import type { PaymentDetail } from "@/lib/payments/payment-data";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import { formatINR } from "@/lib/utils";

type PaymentDetailClientProps = {
  payment: NonNullable<PaymentDetail>;
};

type LinkTarget = "order" | "subscriptionCharge";

function dateTimeValue(value: Date | null) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 16);
}

function targetHref(allocation: PaymentDetailClientProps["payment"]["allocations"][number]) {
  if (allocation.orderId) {
    return `/orders/${allocation.orderId}`;
  }

  return allocation.subscriptionId ? `/subscriptions/${allocation.subscriptionId}` : "/subscriptions";
}

export function PaymentDetailClient({ payment }: PaymentDetailClientProps) {
  const router = useRouter();
  const [amount, setAmount] = useState(payment.amount);
  const [customerId, setCustomerId] = useState(payment.customerId);
  const [method, setMethod] = useState<PaymentMethod>(payment.method);
  const [status, setStatus] = useState<PaymentStatus>(payment.status);
  const [paidAt, setPaidAt] = useState(dateTimeValue(payment.paidAt));
  const [upiRef, setUpiRef] = useState(payment.upiRef ?? "");
  const [provider, setProvider] = useState(payment.provider ?? "");
  const [providerPaymentId, setProviderPaymentId] = useState(payment.providerPaymentId ?? "");
  const [notes, setNotes] = useState(payment.notes ?? "");
  const [linkTarget, setLinkTarget] = useState<LinkTarget>("order");
  const [linkTargetId, setLinkTargetId] = useState(payment.availableOrders[0]?.id ?? "");
  const [linkAmount, setLinkAmount] = useState(payment.unallocatedAmount);
  const [moveTargets, setMoveTargets] = useState<Record<string, string>>({});
  const [allocationAmounts, setAllocationAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(payment.allocations.map((allocation) => [allocation.id, allocation.amount])),
  );
  const [pending, setPending] = useState<string | null>(null);
  const hasAllocations = payment.allocations.length > 0;

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("payment");

    const input: UpdatePaymentInput = {
      id: payment.id,
      amount,
      customerId,
      method,
      notes,
      paidAt,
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

  const activeLinkOptions =
    linkTarget === "order"
      ? payment.availableOrders.map((order) => ({ label: `${order.orderNumber} (${formatINR(order.remainingAmount)} open)`, value: order.id }))
      : payment.availableSubscriptionCharges.map((charge) => ({
          label: `${charge.subscriptionNumber} ${charge.periodStartDate} (${formatINR(charge.remainingAmount)} open)`,
          value: charge.id,
        }));

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Payment details</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">{formatINR(payment.amount)}</h1>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted"
          href="/payments"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Payments
        </Link>
      </div>

      <form onSubmit={submitPayment}>
        <FormCard title="Payment" description="Customer can only be changed while the payment has no allocations.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="grid gap-1.5">
              <FieldLabel>Amount</FieldLabel>
              <input className={inputClasses()} min={0} onChange={(event) => setAmount(event.target.value)} required step="0.01" type="number" value={amount} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Customer</FieldLabel>
              <select className={inputClasses()} disabled={hasAllocations} onChange={(event) => setCustomerId(event.target.value)} value={customerId}>
                {payment.customerOptions.map((customer) => (
                  <option key={customer.id} value={customer.id}>{customer.label} ({customer.phone})</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Method</FieldLabel>
              <select className={inputClasses()} onChange={(event) => setMethod(event.target.value as PaymentMethod)} value={method}>
                {paymentMethodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Status</FieldLabel>
              <select className={inputClasses()} onChange={(event) => setStatus(event.target.value as PaymentStatus)} value={status}>
                {paymentStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputClasses()} onChange={(event) => setPaidAt(event.target.value)} type="datetime-local" value={paidAt} />
            <input className={inputClasses()} onChange={(event) => setUpiRef(event.target.value)} placeholder="UPI ref" value={upiRef} />
            <input className={inputClasses()} onChange={(event) => setProvider(event.target.value)} placeholder="Provider" value={provider} />
            <input className={inputClasses()} onChange={(event) => setProviderPaymentId(event.target.value)} placeholder="Provider payment id" value={providerPaymentId} />
          </div>
          <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} placeholder="Notes" value={notes} />
          <div className="grid gap-3 rounded-lg border border-border bg-background p-3 sm:grid-cols-3">
            <p className="text-sm font-semibold text-muted-foreground">Allocated: <span className="font-bold text-foreground">{formatINR(payment.allocatedAmount)}</span></p>
            <p className="text-sm font-semibold text-muted-foreground">Unallocated: <span className="font-bold text-foreground">{formatINR(payment.unallocatedAmount)}</span></p>
            <Link className="inline-flex items-center gap-2 text-sm font-bold text-primary" href={`/customers/${payment.customer.id}`}>
              View customer <ExternalLink aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div className="flex justify-end">
            <Button disabled={pending === "payment"} type="submit">
              {pending === "payment" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
              Save payment
            </Button>
          </div>
        </FormCard>
      </form>

      <form onSubmit={submitLink}>
        <FormCard title="Link balance" description="Use the unallocated payment balance against an order or subscription charge.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select className={inputClasses()} onChange={(event) => {
              const target = event.target.value as LinkTarget;
              setLinkTarget(target);
              setLinkTargetId(target === "order" ? payment.availableOrders[0]?.id ?? "" : payment.availableSubscriptionCharges[0]?.id ?? "");
            }} value={linkTarget}>
              <option value="order">Order</option>
              <option value="subscriptionCharge">Subscription charge</option>
            </select>
            <select className={inputClasses()} onChange={(event) => setLinkTargetId(event.target.value)} required value={linkTargetId}>
              {activeLinkOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <input className={inputClasses()} max={payment.unallocatedAmount} min={0} onChange={(event) => setLinkAmount(event.target.value)} required step="0.01" type="number" value={linkAmount} />
            <Button disabled={pending === "link" || !linkTargetId || Number(payment.unallocatedAmount) <= 0} type="submit">
              {pending === "link" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
              Link payment
            </Button>
          </div>
        </FormCard>
      </form>

      <FormCard title="Allocations">
        {payment.allocations.length === 0 ? <Empty><EmptyTitle>No allocations linked</EmptyTitle></Empty> : (
          <div className="grid gap-3">
            {payment.allocations.map((allocation) => (
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={allocation.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-foreground">{allocation.targetLabel}</p>
                    <p className="mt-1 text-sm font-semibold text-muted-foreground">{allocation.targetType} - {allocation.targetStatus}</p>
                  </div>
                  <Badge variant="muted">{formatINR(allocation.amount)}</Badge>
                </div>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <input className={inputClasses()} min={0} onChange={(event) => setAllocationAmounts((values) => ({ ...values, [allocation.id]: event.target.value }))} step="0.01" type="number" value={allocationAmounts[allocation.id] ?? allocation.amount} />
                  <Button disabled={pending === `allocation-${allocation.id}`} onClick={() => void saveAllocation(allocation.id)} type="button" variant="outline">
                    Save amount
                  </Button>
                  <Button disabled={pending === `unlink-${allocation.id}`} onClick={() => void unlinkAllocation(allocation.id)} type="button" variant="destructive-outline">
                    <Trash2 aria-hidden="true" className="size-4" />
                    Unlink
                  </Button>
                </div>
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <select className={inputClasses()} onChange={(event) => setMoveTargets((values) => ({ ...values, [allocation.id]: event.target.value }))} value={moveTargets[allocation.id] ?? ""}>
                    <option value="">Move to...</option>
                    {payment.availableOrders.map((order) => <option key={order.id} value={`order:${order.id}`}>{order.orderNumber} ({formatINR(order.remainingAmount)} open)</option>)}
                    {payment.availableSubscriptionCharges.map((charge) => <option key={charge.id} value={`charge:${charge.id}`}>{charge.subscriptionNumber} {charge.periodStartDate} ({formatINR(charge.remainingAmount)} open)</option>)}
                  </select>
                  <Button disabled={pending === `move-${allocation.id}`} onClick={() => void moveAllocation(allocation.id)} type="button" variant="outline">
                    Move
                  </Button>
                  <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted" href={targetHref(allocation)}>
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
