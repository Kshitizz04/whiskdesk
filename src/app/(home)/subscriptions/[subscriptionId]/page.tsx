import { notFound } from "next/navigation";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";
import { getTenantSubscription } from "@/lib/subscriptions/subscription-data";
import {
  subscriptionBillingCycleLabel,
  subscriptionFrequencyLabel,
  subscriptionPriceModeLabel,
  subscriptionServiceSourceLabel,
  subscriptionStatusLabel,
} from "@/lib/subscriptions/subscription-options";
import { formatDate, formatINR } from "@/lib/utils";

type SubscriptionDetailPageProps = {
  params: Promise<{ subscriptionId: string }>;
};

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-2 text-base font-bold text-foreground">{value}</div>
    </div>
  );
}

export default async function SubscriptionDetailPage({ params }: SubscriptionDetailPageProps) {
  const access = await getTenantFeatureAccess(featurePolicies.subscriptions);

  if (access.status === "disabled") {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
        <Empty>
          <EmptyTitle>Subscriptions are disabled for this workspace</EmptyTitle>
        </Empty>
      </section>
    );
  }

  const { subscriptionId } = await params;
  const subscription = await getTenantSubscription(subscriptionId);

  if (!subscription) {
    notFound();
  }

  return (
    <section className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <header>
        <p className="text-sm font-semibold text-muted-foreground">Subscription details</p>
        <h1 className="mt-1 text-3xl font-bold tracking-normal">{subscription.subscriptionNumber}</h1>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Contract</CardTitle>
          <CardDescription>Customer, status, dates, and billing summary.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <DetailRow label="Customer" value={`${subscription.customerName} (${subscription.customerPhone})`} />
          <DetailRow label="Status" value={subscriptionStatusLabel(subscription.status)} />
          <DetailRow label="Start date" value={formatDate(subscription.startDate)} />
          <DetailRow label="End date" value={formatDate(subscription.endDate)} />
          <DetailRow label="Billing cycle" value={subscriptionBillingCycleLabel(subscription.billingCycle)} />
          <DetailRow label="Price mode" value={subscriptionPriceModeLabel(subscription.priceMode)} />
          <DetailRow label="Per-service base" value={formatINR(subscription.perServiceAmount)} />
          <DetailRow label="Scheduled services" value={subscription.scheduledServiceCount} />
          <DetailRow label="Calculated base" value={formatINR(subscription.calculatedBaseAmount)} />
          <DetailRow label="Base override" value={subscription.overriddenBaseAmount ? formatINR(subscription.overriddenBaseAmount) : "-"} />
          <DetailRow label="Final base" value={formatINR(subscription.finalBaseAmount)} />
          <DetailRow label="Discount" value={formatINR(subscription.discountAmount)} />
          <DetailRow label="Discounted base" value={formatINR(subscription.discountedBaseAmount)} />
          <DetailRow label="Tax" value={`${formatINR(subscription.taxAmount)} (${subscription.taxRateSnapshot ?? "0.00"}%)`} />
          <DetailRow label="Total" value={formatINR(subscription.totalAmount)} />
          <DetailRow label="Effective per service" value={formatINR(subscription.effectivePerServiceAmount)} />
          <DetailRow label="Created" value={formatDate(subscription.createdAt)} />
          <DetailRow label="Notes" value={subscription.notes || "-"} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Services</CardTitle>
          <CardDescription>Recurring services attached to this subscription.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {subscription.services.length > 0 ? (
            subscription.services.map((service) => (
              <article className="grid gap-3 rounded-lg border border-border bg-background p-4" key={service.id}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-foreground">{service.serviceName}</h3>
                  <span className="rounded-md bg-muted px-2 py-1 text-xs font-bold text-muted-foreground">
                    {subscriptionServiceSourceLabel(service.sourceType)}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <DetailRow label="Frequency" value={subscriptionFrequencyLabel(service.frequency)} />
                  {service.planSnapshot?.variantName ? (
                    <DetailRow
                      label="Plan variant"
                      value={`${service.planSnapshot.variantName} - ${formatINR(service.planSnapshot.variantAmount ?? "0")}`}
                    />
                  ) : null}
                  <DetailRow label="Fulfillment" value={service.fulfillmentMode} />
                  <DetailRow label="Slot" value={service.slotName || "-"} />
                  <DetailRow label="Requested time" value={service.requestedTime || "-"} />
                  <DetailRow label="Description" value={service.serviceDescription || "-"} />
                </div>
                {service.selectedOptionsSnapshot.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-sm font-bold text-foreground">Selected options</p>
                    <div className="flex flex-wrap gap-2">
                      {service.selectedOptionsSnapshot.map((option) => (
                        <span
                          className="rounded-md border border-border bg-card px-2 py-1 text-xs font-bold text-muted-foreground"
                          key={`${option.groupId}-${option.choiceId}`}
                        >
                          {option.groupName}: {option.choiceLabel}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
                {service.items.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-sm font-bold text-foreground">Recurring items</p>
                    {service.items.map((item) => (
                      <div className="rounded-lg border border-border bg-card p-3" key={item.id}>
                        <p className="text-sm font-bold text-foreground">
                          {item.itemName}
                          {item.variantName ? ` - ${item.variantName}` : ""}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-muted-foreground">
                          {item.quantity} {item.pricingUnit} - {formatINR(item.lineTotal)}
                        </p>
                        {item.kitchenNote ? (
                          <p className="mt-1 text-xs font-semibold text-muted-foreground">{item.kitchenNote}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            ))
          ) : (
            <DetailRow label="Service" value="No service attached" />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
