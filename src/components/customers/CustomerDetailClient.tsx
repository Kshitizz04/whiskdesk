"use client";

import { ArrowLeft, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  deleteCustomerAddress,
  setDefaultCustomerAddress,
  updateCustomer,
  upsertCustomerAddress,
  type UpsertCustomerAddressInput,
} from "@/actions/customer.actions";
import { createPayment, type CreatePaymentInput } from "@/actions/payment.actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import type { CustomerDetail, CustomerDetailAddress } from "@/lib/customers/customer-data";
import { paymentMethodOptions, paymentStatusOptions, type PaymentMethod, type PaymentStatus } from "@/lib/payments/payment-options";
import { formatDate, formatINR } from "@/lib/utils";

type CustomerDetailClientProps = {
  customer: CustomerDetail;
};

type AddressFormState = {
  id: string | null;
  city: string;
  deliveryInstructions: string;
  isDefault: boolean;
  label: string;
  landmark: string;
  line1: string;
  line2: string;
  phone: string;
  pincode: string;
  recipientName: string;
  state: string;
};

type PaymentFormState = {
  amount: string;
  method: PaymentMethod;
  notes: string;
  paidAt: string;
  provider: string;
  providerPaymentId: string;
  status: PaymentStatus;
  upiRef: string;
};

const blankAddress: AddressFormState = {
  id: null,
  city: "",
  deliveryInstructions: "",
  isDefault: false,
  label: "Home",
  landmark: "",
  line1: "",
  line2: "",
  phone: "",
  pincode: "",
  recipientName: "",
  state: "",
};

function addressFormFrom(address: CustomerDetailAddress): AddressFormState {
  return {
    id: address.id,
    city: address.city ?? "",
    deliveryInstructions: address.deliveryInstructions ?? "",
    isDefault: address.isDefault,
    label: address.label,
    landmark: address.landmark ?? "",
    line1: address.line1,
    line2: address.line2 ?? "",
    phone: address.phone ?? "",
    pincode: address.pincode ?? "",
    recipientName: address.recipientName ?? "",
    state: address.state ?? "",
  };
}

function addressInput(customerId: string, address: AddressFormState): UpsertCustomerAddressInput {
  return {
    addressId: address.id,
    customerId,
    city: address.city,
    deliveryInstructions: address.deliveryInstructions,
    isDefault: address.isDefault,
    label: address.label,
    landmark: address.landmark,
    line1: address.line1,
    line2: address.line2,
    phone: address.phone,
    pincode: address.pincode,
    recipientName: address.recipientName,
    state: address.state,
  };
}

function paymentFormInitial(): PaymentFormState {
  return {
    amount: "",
    method: "upi",
    notes: "",
    paidAt: "",
    provider: "",
    providerPaymentId: "",
    status: "successful",
    upiRef: "",
  };
}

function parseTags(value: string) {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const rawTag of value.split(",")) {
    const tag = rawTag.trim();
    const key = tag.toLocaleLowerCase();

    if (tag && !seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }

  return tags;
}

function CardLink({ children, href }: { children: React.ReactNode; href: string }) {
  return (
    <Link className="rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted" href={href}>
      {children}
    </Link>
  );
}

export function CustomerDetailClient({ customer }: CustomerDetailClientProps) {
  const router = useRouter();
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone);
  const [whatsappPhone, setWhatsappPhone] = useState(customer.whatsappPhone ?? "");
  const [tags, setTags] = useState(customer.tags.join(", "));
  const [notes, setNotes] = useState(customer.notes ?? "");
  const [addresses, setAddresses] = useState<AddressFormState[]>(() => customer.addresses.map(addressFormFrom));
  const [paymentForm, setPaymentForm] = useState<PaymentFormState>(() => paymentFormInitial());
  const [pending, setPending] = useState<string | null>(null);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("profile");

    try {
      await updateCustomer({
        id: customer.id,
        name,
        notes,
        phone,
        tags: parseTags(tags),
        whatsappPhone,
      });
      router.refresh();
      toast.success("Customer updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Customer could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function saveAddress(address: AddressFormState) {
    setPending(`address-${address.id ?? "new"}`);

    try {
      await upsertCustomerAddress(addressInput(customer.id, address));
      router.refresh();
      toast.success("Address saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Address could not be saved.");
    } finally {
      setPending(null);
    }
  }

  async function makeDefault(addressId: string) {
    setPending(`default-${addressId}`);

    try {
      await setDefaultCustomerAddress(customer.id, addressId);
      router.refresh();
      toast.success("Default address updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Default address could not be updated.");
    } finally {
      setPending(null);
    }
  }

  async function removeAddress(addressId: string) {
    setPending(`delete-${addressId}`);

    try {
      await deleteCustomerAddress(customer.id, addressId);
      router.refresh();
      toast.success("Address deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Address could not be deleted.");
    } finally {
      setPending(null);
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("payment");

    const input: CreatePaymentInput = {
      amount: paymentForm.amount,
      customerId: customer.id,
      method: paymentForm.method,
      notes: paymentForm.notes,
      paidAt: paymentForm.paidAt,
      provider: paymentForm.provider,
      providerPaymentId: paymentForm.providerPaymentId,
      status: paymentForm.status,
      upiRef: paymentForm.upiRef,
    };

    try {
      const payment = await createPayment(input);
      router.refresh();
      setPaymentForm(paymentFormInitial());
      toast.success("Payment created.");
      router.push(`/payments/${payment.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be saved.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">Customer details</p>
          <h1 className="mt-1 text-3xl font-bold tracking-normal">{customer.name}</h1>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted"
          href="/customers"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Customers
        </Link>
      </div>

      <form onSubmit={submitProfile}>
        <FormCard title="Profile" description="Edit the customer record used by new orders, payments, and subscriptions.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1.5">
              <FieldLabel>Name</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setName(event.target.value)} required value={name} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>Phone</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setPhone(event.target.value)} required value={phone} />
            </label>
            <label className="grid gap-1.5">
              <FieldLabel>WhatsApp</FieldLabel>
              <input className={inputClasses()} onChange={(event) => setWhatsappPhone(event.target.value)} value={whatsappPhone} />
            </label>
          </div>
          <label className="grid gap-1.5">
            <FieldLabel>Tags</FieldLabel>
            <input className={inputClasses()} onChange={(event) => setTags(event.target.value)} value={tags} />
          </label>
          <label className="grid gap-1.5">
            <FieldLabel>Notes</FieldLabel>
            <textarea className={textareaClasses("min-h-20")} onChange={(event) => setNotes(event.target.value)} value={notes} />
          </label>
          <div className="flex justify-end">
            <Button disabled={pending === "profile"} type="submit">
              {pending === "profile" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
              Save profile
            </Button>
          </div>
        </FormCard>
      </form>

      <FormCard title="Addresses" description="Saved delivery addresses for this customer.">
        <div className="grid gap-3">
          {addresses.map((address, index) => (
            <div className="grid gap-3 rounded-lg border border-border bg-background p-3" key={address.id ?? `new-${index}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-foreground">{address.label || "Address"}</h3>
                  {address.isDefault ? <Badge variant="success">Default</Badge> : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {address.id && !address.isDefault ? (
                    <Button disabled={pending === `default-${address.id}`} onClick={() => void makeDefault(address.id!)} size="sm" type="button" variant="outline">
                      Default
                    </Button>
                  ) : null}
                  <Button disabled={pending === `address-${address.id ?? "new"}`} onClick={() => void saveAddress(address)} size="sm" type="button">
                    Save
                  </Button>
                  {address.id ? (
                    <Button disabled={pending === `delete-${address.id}`} onClick={() => void removeAddress(address.id!)} size="icon" type="button" variant="destructive-outline">
                      <Trash2 aria-hidden="true" className="size-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, label: event.target.value } : row))} placeholder="Label" value={address.label} />
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, recipientName: event.target.value } : row))} placeholder="Recipient" value={address.recipientName} />
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, phone: event.target.value } : row))} placeholder="Address phone" value={address.phone} />
              </div>
              <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, line1: event.target.value } : row))} placeholder="Address line 1" required value={address.line1} />
              <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, line2: event.target.value } : row))} placeholder="Address line 2" value={address.line2} />
              <div className="grid gap-3 sm:grid-cols-3">
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, city: event.target.value } : row))} placeholder="City" value={address.city} />
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, state: event.target.value } : row))} placeholder="State" value={address.state} />
                <input className={inputClasses()} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, pincode: event.target.value } : row))} placeholder="Pincode" value={address.pincode} />
              </div>
              <textarea className={textareaClasses("min-h-20")} onChange={(event) => setAddresses((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, deliveryInstructions: event.target.value } : row))} placeholder="Delivery instructions" value={address.deliveryInstructions} />
            </div>
          ))}
        </div>
        <Button onClick={() => setAddresses((rows) => [...rows, { ...blankAddress, isDefault: rows.length === 0 }])} type="button" variant="outline">
          <Plus aria-hidden="true" className="size-4" />
          Add address
        </Button>
      </FormCard>

      <FormCard title="Quick payment">
        <form className="grid gap-3" onSubmit={submitPayment}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input className={inputClasses()} min={0} onChange={(event) => setPaymentForm((form) => ({ ...form, amount: event.target.value }))} placeholder="Amount" required step="0.01" type="number" value={paymentForm.amount} />
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, method: event.target.value as PaymentMethod }))} value={paymentForm.method}>
              {paymentMethodOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <select className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, status: event.target.value as PaymentStatus }))} value={paymentForm.status}>
              {paymentStatusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <input className={inputClasses()} onChange={(event) => setPaymentForm((form) => ({ ...form, paidAt: event.target.value }))} type="datetime-local" value={paymentForm.paidAt} />
          </div>
          <textarea className={textareaClasses("min-h-20")} onChange={(event) => setPaymentForm((form) => ({ ...form, notes: event.target.value }))} placeholder="Payment notes" value={paymentForm.notes} />
          <div className="flex justify-end">
            <Button disabled={pending === "payment"} type="submit">
              {pending === "payment" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Plus aria-hidden="true" className="size-4" />}
              Add payment
            </Button>
          </div>
        </form>
      </FormCard>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted"
          href={`/orders/new?customerId=${customer.id}`}
        >
          <Plus aria-hidden="true" className="size-4" />
          New order
        </Link>
        <Link
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted"
          href={`/subscriptions/new?customerId=${customer.id}`}
        >
          <Plus aria-hidden="true" className="size-4" />
          New subscription
        </Link>
      </div>

      <FormCard title="Linked orders">
        {customer.orders.length === 0 ? <Empty><EmptyTitle>No linked orders</EmptyTitle></Empty> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {customer.orders.map((order) => (
              <CardLink href={`/orders/${order.id}`} key={order.id}>
                <p className="font-bold text-foreground">{order.orderNumber}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{formatDate(order.scheduledDate)} - {formatINR(order.totalAmount)}</p>
              </CardLink>
            ))}
          </div>
        )}
      </FormCard>

      <FormCard title="Linked payments">
        {customer.payments.length === 0 ? <Empty><EmptyTitle>No linked payments</EmptyTitle></Empty> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {customer.payments.map((payment) => (
              <CardLink href={`/payments/${payment.id}`} key={payment.id}>
                <p className="font-bold text-foreground">{formatINR(payment.amount)}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{payment.status} {payment.paidAt ? `- ${formatDate(payment.paidAt)}` : ""}</p>
              </CardLink>
            ))}
          </div>
        )}
      </FormCard>

      <FormCard title="Linked subscriptions">
        {customer.subscriptions.length === 0 ? <Empty><EmptyTitle>No linked subscriptions</EmptyTitle></Empty> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {customer.subscriptions.map((subscription) => (
              <CardLink href={`/subscriptions/${subscription.id}`} key={subscription.id}>
                <p className="font-bold text-foreground">{subscription.subscriptionNumber}</p>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{subscription.status} - {formatINR(subscription.totalAmount)}</p>
              </CardLink>
            ))}
          </div>
        )}
      </FormCard>

      <FormCard title="Subscription charges">
        {customer.subscriptionCharges.length === 0 ? <Empty><EmptyTitle>No subscription charges</EmptyTitle></Empty> : (
          <div className="grid gap-2 sm:grid-cols-2">
            {customer.subscriptionCharges.map((charge) => (
              <CardLink href={`/subscriptions/${charge.subscriptionId}`} key={charge.id}>
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-foreground">{formatINR(charge.amount)}</p>
                  <ExternalLink aria-hidden="true" className="size-4 text-muted-foreground" />
                </div>
                <p className="mt-1 text-sm font-semibold text-muted-foreground">{charge.subscriptionNumber} - {charge.status}</p>
              </CardLink>
            ))}
          </div>
        )}
      </FormCard>
    </section>
  );
}
