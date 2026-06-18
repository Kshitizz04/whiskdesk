"use client";

import { ArrowLeft, Edit3, Eye, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type React from "react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  deleteCustomerAddress,
  setDefaultCustomerAddress,
  updateCustomer,
  upsertCustomerAddress,
  type UpsertCustomerAddressInput,
} from "@/actions/customer.actions";
import { FieldLabel, FormCard, inputClasses, textareaClasses } from "@/components/detail/FormControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import useIsDesktop from "@/hooks/useIsDesktop";
import type { CustomerDetail, CustomerDetailAddress, CustomerStats } from "@/lib/customers/customer-data";
import {
  fulfillmentModeOptions,
  orderPaymentStatusOptions,
  orderSourceOptions,
  orderStatusOptions,
} from "@/lib/orders/order-options";
import {
  subscriptionBillingCycleOptions,
  subscriptionPriceModeOptions,
  subscriptionStatusOptions,
} from "@/lib/subscriptions/subscription-options";
import { cn, formatDate, formatINR } from "@/lib/utils";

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

type ProfileFormState = {
  name: string;
  notes: string;
  phone: string;
  tags: string;
  whatsappPhone: string;
};

type StatsState =
  | { status: "loading"; data: null; error: null }
  | { status: "loaded"; data: CustomerStats; error: null }
  | { status: "error"; data: null; error: string };

const allOption: ComboboxOption = { label: "All", value: "all" };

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

function profileFormFrom(customer: CustomerDetail): ProfileFormState {
  return {
    name: customer.name,
    notes: customer.notes ?? "",
    phone: customer.phone,
    tags: customer.tags.join(", "),
    whatsappPhone: customer.whatsappPhone ?? "",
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

function optionLabel(options: readonly { label: string; value: string }[], value: string) {
  return options.find((option) => option.value === value)?.label ?? value;
}

function addressLine(address: Pick<CustomerDetailAddress, "city" | "landmark" | "line1" | "line2" | "pincode" | "state"> | AddressFormState) {
  return [address.line1, address.line2, address.landmark, address.city, address.state, address.pincode]
    .filter(Boolean)
    .join(", ");
}

function orderStatusVariant(status: string): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "delivered") {
    return "success";
  }
  if (status === "cancelled") {
    return "destructive";
  }
  if (status === "in_prep" || status === "ready" || status === "out_for_delivery") {
    return "warning";
  }
  if (status === "draft") {
    return "muted";
  }
  return "outline";
}

function paymentStatusVariant(status: string): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "paid") {
    return "success";
  }
  if (status === "partial") {
    return "warning";
  }
  if (status === "refunded") {
    return "muted";
  }
  return "outline";
}

function subscriptionStatusVariant(status: string): React.ComponentProps<typeof Badge>["variant"] {
  if (status === "active") {
    return "success";
  }
  if (status === "paused") {
    return "warning";
  }
  if (status === "cancelled") {
    return "destructive";
  }
  return "muted";
}

function DetailTile({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm font-semibold text-foreground">{value}</div>
    </div>
  );
}

function StatTile({ label, value, hint }: { hint?: string; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-bold uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 text-xl font-bold text-foreground">{value}</div>
      {hint ? <p className="mt-1 text-xs font-semibold text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function AddressFields({
  address,
  onChange,
}: {
  address: AddressFormState;
  onChange: (address: AddressFormState) => void;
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
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, line1: event.target.value })} required value={address.line1} />
      </label>

      <label className="grid gap-1.5">
        <FieldLabel>Address line 2</FieldLabel>
        <input className={inputClasses()} onChange={(event) => onChange({ ...address, line2: event.target.value })} value={address.line2} />
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5">
          <FieldLabel>City</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, city: event.target.value })} value={address.city} />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>State</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, state: event.target.value })} value={address.state} />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Pincode</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, pincode: event.target.value })} value={address.pincode} />
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <FieldLabel>Landmark</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, landmark: event.target.value })} value={address.landmark} />
        </label>
        <label className="grid gap-1.5">
          <FieldLabel>Address phone</FieldLabel>
          <input className={inputClasses()} onChange={(event) => onChange({ ...address, phone: event.target.value })} value={address.phone} />
        </label>
      </div>

      <label className="grid gap-1.5">
        <FieldLabel>Delivery instructions</FieldLabel>
        <textarea className={textareaClasses("min-h-20")} onChange={(event) => onChange({ ...address, deliveryInstructions: event.target.value })} value={address.deliveryInstructions} />
      </label>

      <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground">
        <input checked={address.isDefault} onChange={(event) => onChange({ ...address, isDefault: event.target.checked })} type="checkbox" />
        Default address
      </label>
    </div>
  );
}

function CustomerStatsPanel({ customerId }: { customerId: string }) {
  const [statsState, setStatsState] = useState<StatsState>({ status: "loading", data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();

    fetch(`/api/customers/${encodeURIComponent(customerId)}/stats`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Customer statistics could not be loaded.");
        }

        return response.json() as Promise<CustomerStats>;
      })
      .then((data) => setStatsState({ status: "loaded", data, error: null }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setStatsState({
          status: "error",
          data: null,
          error: error instanceof Error ? error.message : "Customer statistics could not be loaded.",
        });
      });

    return () => controller.abort();
  }, [customerId]);

  if (statsState.status === "loading") {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div className="h-24 animate-pulse rounded-lg border border-border bg-muted" key={index} />
        ))}
      </div>
    );
  }

  if (statsState.status === "error") {
    return (
      <div className="rounded-lg border border-border bg-background p-3 text-sm font-semibold text-destructive">
        {statsState.error}
      </div>
    );
  }

  const stats = statsState.data;

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile hint={`${stats.completedOrders.toLocaleString("en-IN")} delivered`} label="Orders" value={stats.orderCount.toLocaleString("en-IN")} />
        <StatTile hint={`${stats.orderPendingCount.toLocaleString("en-IN")} pending`} label="Order value" value={formatINR(stats.totalOrderAmount)} />
        <StatTile hint={`${stats.activeSubscriptions.toLocaleString("en-IN")} active`} label="Subscriptions" value={stats.subscriptionCount.toLocaleString("en-IN")} />
        <StatTile hint={`${formatINR(stats.subscriptionBilledAmount)} billed`} label="Subscription value" value={formatINR(stats.subscriptionTotalAmount)} />
        <StatTile hint={`${formatINR(stats.totalPaymentAmount)} recorded`} label="Payments made" value={stats.paymentCount.toLocaleString("en-IN")} />
        <StatTile hint={`${formatINR(stats.totalAllocatedAmount)} allocated`} label="Total paid" value={formatINR(stats.totalPaidAmount)} />
        <StatTile hint={`${formatINR(stats.totalAllocatedAmount)} allocated`} label="Unallocated" value={formatINR(stats.totalUnallocatedAmount)} />
        <StatTile hint={`${stats.orderPaidCount.toLocaleString("en-IN")} orders paid`} label="Order balance" value={formatINR(stats.orderOutstandingAmount)} />
        <StatTile hint={`${stats.subscriptionPaidCharges.toLocaleString("en-IN")} charges paid`} label="Subscription balance" value={formatINR(stats.subscriptionOutstandingAmount)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <DetailTile label="Average order" value={formatINR(stats.averageOrderValue)} />
        <DetailTile label="Unpaid or partial orders" value={stats.orderUnpaidOrPartialCount.toLocaleString("en-IN")} />
        <DetailTile label="Last activity" value={stats.lastPaymentAt ? `Paid ${formatDate(stats.lastPaymentAt)}` : stats.lastOrderDate ? `Ordered ${formatDate(stats.lastOrderDate)}` : "No activity yet"} />
      </div>
    </div>
  );
}

export function CustomerDetailClient({ customer }: CustomerDetailClientProps) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileForm, setProfileForm] = useState<ProfileFormState>(() => profileFormFrom(customer));
  const [addresses, setAddresses] = useState<AddressFormState[]>(() => customer.addresses.map(addressFormFrom));
  const [addressEditor, setAddressEditor] = useState<AddressFormState | null>(null);
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderPaymentFilter, setOrderPaymentFilter] = useState("all");
  const [subscriptionStatusFilter, setSubscriptionStatusFilter] = useState("all");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const filteredOrders = useMemo(
    () => customer.orders.filter((order) =>
      (orderStatusFilter === "all" || order.status === orderStatusFilter) &&
      (orderPaymentFilter === "all" || order.paymentStatus === orderPaymentFilter),
    ),
    [customer.orders, orderPaymentFilter, orderStatusFilter],
  );
  const filteredSubscriptions = useMemo(
    () => customer.subscriptions.filter((subscription) =>
      subscriptionStatusFilter === "all" || subscription.status === subscriptionStatusFilter,
    ),
    [customer.subscriptions, subscriptionStatusFilter],
  );
  const orderStatusFilterOptions = [allOption, ...orderStatusOptions];
  const orderPaymentFilterOptions = [allOption, ...orderPaymentStatusOptions];
  const subscriptionStatusFilterOptions = [allOption, ...subscriptionStatusOptions];

  function openDrawer() {
    setProfileForm(profileFormFrom(customer));
    setAddresses(customer.addresses.map(addressFormFrom));
    setAddressEditor(null);
    setFormError(null);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    if (pending) {
      return;
    }

    setDrawerOpen(false);
    setAddressEditor(null);
    setFormError(null);
  }

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("profile");
    setFormError(null);

    try {
      await updateCustomer({
        id: customer.id,
        name: profileForm.name,
        notes: profileForm.notes,
        phone: profileForm.phone,
        tags: parseTags(profileForm.tags),
        whatsappPhone: profileForm.whatsappPhone,
      });
      router.refresh();
      toast.success("Customer updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Customer could not be updated.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(null);
    }
  }

  async function saveAddress() {
    if (!addressEditor) {
      return;
    }

    setPending(`address-${addressEditor.id ?? "new"}`);
    setFormError(null);

    try {
      const savedAddress = await upsertCustomerAddress(addressInput(customer.id, addressEditor));
      setAddresses((current) => {
        const nextAddress = { ...addressEditor, id: savedAddress.id };
        const nextRows = nextAddress.id && current.some((address) => address.id === nextAddress.id)
          ? current.map((address) => (address.id === nextAddress.id ? nextAddress : address))
          : [...current, nextAddress];

        return nextAddress.isDefault
          ? nextRows.map((address) => ({ ...address, isDefault: address.id === nextAddress.id }))
          : nextRows;
      });
      router.refresh();
      setAddressEditor(null);
      toast.success("Address saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Address could not be saved.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(null);
    }
  }

  async function makeDefault(addressId: string) {
    setPending(`default-${addressId}`);
    setFormError(null);

    try {
      await setDefaultCustomerAddress(customer.id, addressId);
      setAddresses((current) => current.map((address) => ({ ...address, isDefault: address.id === addressId })));
      router.refresh();
      toast.success("Default address updated.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Default address could not be updated.";
      setFormError(message);
      toast.error(message);
    } finally {
      setPending(null);
    }
  }

  async function removeAddress(addressId: string) {
    setPending(`delete-${addressId}`);
    setFormError(null);

    try {
      await deleteCustomerAddress(customer.id, addressId);
      setAddresses((current) => current.filter((address) => address.id !== addressId));
      router.refresh();
      setAddressEditor(null);
      toast.success("Address deleted.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Address could not be deleted.";
      setFormError(message);
      toast.error(message);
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

      <Tabs className="grid gap-4" defaultValue="overview">
        <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-fit">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-4">
            <FormCard title="Profile">
              <div className="grid gap-3 rounded-lg border border-border bg-background p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xl font-bold text-foreground">{customer.name}</p>
                      {customer.tags.map((tag) => <Badge key={tag} variant="muted">{tag}</Badge>)}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted-foreground">
                      <span>{customer.phone}</span>
                      {customer.whatsappPhone ? <span>WhatsApp {customer.whatsappPhone}</span> : null}
                      <span>Added {formatDate(customer.createdAt)}</span>
                      <span>Updated {formatDate(customer.updatedAt)}</span>
                    </div>
                    {customer.notes ? <p className="mt-2 line-clamp-2 text-sm font-medium text-muted-foreground">{customer.notes}</p> : null}
                  </div>
                  <Button onClick={openDrawer} type="button" variant="outline">
                    <Edit3 aria-hidden="true" className="size-4" />
                    Edit
                  </Button>
                </div>
              </div>
            </FormCard>

            <FormCard title="Statistics" description="Loaded separately from the profile so the page can render quickly.">
              <CustomerStatsPanel customerId={customer.id} />
            </FormCard>
          </div>
        </TabsContent>

        <TabsContent value="orders">
          <FormCard title="Orders" description="Read-only order history for this customer.">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <label className="grid gap-1.5">
                <FieldLabel>Status</FieldLabel>
                <Combobox onValueChange={setOrderStatusFilter} options={orderStatusFilterOptions} value={orderStatusFilter} />
              </label>
              <label className="grid gap-1.5">
                <FieldLabel>Payment</FieldLabel>
                <Combobox onValueChange={setOrderPaymentFilter} options={orderPaymentFilterOptions} value={orderPaymentFilter} />
              </label>
              <div className="self-end rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-muted-foreground">
                {filteredOrders.length.toLocaleString("en-IN")} of {customer.orders.length.toLocaleString("en-IN")}
              </div>
            </div>

            {filteredOrders.length === 0 ? <Empty><EmptyTitle>No orders match these filters</EmptyTitle></Empty> : (
              <div className="grid gap-3">
                {filteredOrders.map((order) => (
                  <div className="grid gap-3 rounded-lg border border-border bg-background p-3 lg:grid-cols-[minmax(0,1fr)_auto]" key={order.id}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-foreground">{order.orderNumber}</p>
                        <Badge variant={orderStatusVariant(order.status)}>{optionLabel(orderStatusOptions, order.status)}</Badge>
                        <Badge variant={paymentStatusVariant(order.paymentStatus)}>{optionLabel(orderPaymentStatusOptions, order.paymentStatus)}</Badge>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        <DetailTile label="Scheduled" value={formatDate(order.scheduledDate)} />
                        <DetailTile label="Total" value={formatINR(order.totalAmount)} />
                        <DetailTile label="Fulfillment" value={optionLabel(fulfillmentModeOptions, order.fulfillmentMode)} />
                        <DetailTile label="Source" value={optionLabel(orderSourceOptions, order.source)} />
                      </div>
                    </div>
                    <Link
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted lg:self-center"
                      href={`/orders/${order.id}`}
                    >
                      <Eye aria-hidden="true" className="size-4" />
                      View
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </FormCard>
        </TabsContent>

        <TabsContent value="subscriptions">
          <FormCard title="Subscriptions" description="Read-only subscription history for this customer.">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="grid gap-1.5">
                <FieldLabel>Status</FieldLabel>
                <Combobox onValueChange={setSubscriptionStatusFilter} options={subscriptionStatusFilterOptions} value={subscriptionStatusFilter} />
              </label>
              <div className="self-end rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-muted-foreground">
                {filteredSubscriptions.length.toLocaleString("en-IN")} of {customer.subscriptions.length.toLocaleString("en-IN")}
              </div>
            </div>

            {filteredSubscriptions.length === 0 ? <Empty><EmptyTitle>No subscriptions match these filters</EmptyTitle></Empty> : (
              <div className="grid gap-3">
                {filteredSubscriptions.map((subscription) => (
                  <div className="grid gap-3 rounded-lg border border-border bg-background p-3 lg:grid-cols-[minmax(0,1fr)_auto]" key={subscription.id}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-foreground">{subscription.subscriptionNumber}</p>
                        <Badge variant={subscriptionStatusVariant(subscription.status)}>
                          {optionLabel(subscriptionStatusOptions, subscription.status)}
                        </Badge>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        <DetailTile label="Window" value={`${formatDate(subscription.startDate)} to ${formatDate(subscription.endDate)}`} />
                        <DetailTile label="Total" value={formatINR(subscription.totalAmount)} />
                        <DetailTile label="Billing" value={optionLabel(subscriptionBillingCycleOptions, subscription.billingCycle)} />
                        <DetailTile label="Pricing" value={optionLabel(subscriptionPriceModeOptions, subscription.priceMode)} />
                      </div>
                    </div>
                    <Link
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted lg:self-center"
                      href={`/subscriptions/${subscription.id}`}
                    >
                      <Eye aria-hidden="true" className="size-4" />
                      View
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </FormCard>
        </TabsContent>
      </Tabs>

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={(open) => (open ? setDrawerOpen(true) : closeDrawer())}
        open={drawerOpen}
      >
        <DrawerContent className="h-[85dvh] md:h-dvh">
          <form className="flex h-full min-h-0 flex-col" onSubmit={submitProfile}>
            <DrawerHeader>
              <DrawerTitle>Edit customer</DrawerTitle>
              <DrawerDescription>Update profile details and saved delivery addresses.</DrawerDescription>
            </DrawerHeader>
            <DrawerBody className="grid content-start gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <FieldLabel>Name</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setProfileForm((form) => ({ ...form, name: event.target.value }))} required value={profileForm.name} />
                </label>
                <label className="grid gap-1.5">
                  <FieldLabel>Phone</FieldLabel>
                  <input className={inputClasses()} onChange={(event) => setProfileForm((form) => ({ ...form, phone: event.target.value }))} required value={profileForm.phone} />
                </label>
              </div>

              <label className="grid gap-1.5">
                <FieldLabel>WhatsApp phone</FieldLabel>
                <input className={inputClasses()} onChange={(event) => setProfileForm((form) => ({ ...form, whatsappPhone: event.target.value }))} value={profileForm.whatsappPhone} />
              </label>

              <label className="grid gap-1.5">
                <FieldLabel>Tags</FieldLabel>
                <input className={inputClasses()} onChange={(event) => setProfileForm((form) => ({ ...form, tags: event.target.value }))} placeholder="Regular, weekly, catering" value={profileForm.tags} />
              </label>

              <label className="grid gap-1.5">
                <FieldLabel>Notes</FieldLabel>
                <textarea className={textareaClasses("min-h-20")} onChange={(event) => setProfileForm((form) => ({ ...form, notes: event.target.value }))} value={profileForm.notes} />
              </label>

              <div className="grid gap-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-foreground">Addresses</p>
                  <Button
                    onClick={() => setAddressEditor({ ...blankAddress, isDefault: addresses.length === 0 })}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Add address
                  </Button>
                </div>

                {addresses.length === 0 ? (
                  <div className="rounded-lg border border-border bg-background p-3 text-sm font-semibold text-muted-foreground">
                    No saved addresses.
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {addresses.map((address) => (
                      <div className="grid gap-2 rounded-lg border border-border bg-background p-3 sm:grid-cols-[minmax(0,1fr)_auto]" key={address.id ?? "new"}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-foreground">{address.label || "Address"}</p>
                            {address.isDefault ? <Badge variant="success">Default</Badge> : null}
                          </div>
                          <p className="mt-1 line-clamp-1 text-sm font-semibold text-muted-foreground">{addressLine(address) || "No address line"}</p>
                        </div>
                        <div className="flex gap-2">
                          {address.id && !address.isDefault ? (
                            <Button disabled={pending === `default-${address.id}`} onClick={() => void makeDefault(address.id!)} size="sm" type="button" variant="outline">
                              Default
                            </Button>
                          ) : null}
                          <Button onClick={() => setAddressEditor(address)} size="sm" type="button" variant="outline">
                            Edit
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {addressEditor ? (
                <div className="grid gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">{addressEditor.id ? "Edit address" : "Add address"}</p>
                    <Button onClick={() => setAddressEditor(null)} size="sm" type="button" variant="ghost">
                      <X aria-hidden="true" className="size-4" />
                      Close
                    </Button>
                  </div>
                  <AddressFields address={addressEditor} onChange={setAddressEditor} />
                  <div className={cn("grid gap-2", addressEditor.id ? "sm:grid-cols-[auto_1fr]" : "")}>
                    {addressEditor.id ? (
                      <Button disabled={pending === `delete-${addressEditor.id}`} onClick={() => void removeAddress(addressEditor.id!)} type="button" variant="destructive-outline">
                        <Trash2 aria-hidden="true" className="size-4" />
                        Delete address
                      </Button>
                    ) : null}
                    <Button disabled={pending === `address-${addressEditor.id ?? "new"}`} onClick={() => void saveAddress()} type="button">
                      {pending === `address-${addressEditor.id ?? "new"}` ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
                      Save address
                    </Button>
                  </div>
                </div>
              ) : null}
            </DrawerBody>

            <div className="shrink-0 border-t border-border bg-card p-4">
              {formError ? <p className="mb-3 text-sm font-semibold text-destructive">{formError}</p> : null}
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={Boolean(pending)} onClick={closeDrawer} type="button" variant="outline">
                  Cancel
                </Button>
                <Button disabled={Boolean(pending)} type="submit">
                  {pending === "profile" ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
                  Save profile
                </Button>
              </div>
            </div>
          </form>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
