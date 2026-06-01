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
          <DetailRow label="End date" value={subscription.endDate ? formatDate(subscription.endDate) : "No end date"} />
          <DetailRow label="Billing cycle" value={subscriptionBillingCycleLabel(subscription.billingCycle)} />
          <DetailRow label="Cycle amount" value={formatINR(subscription.cycleAmount)} />
          <DetailRow label="Price mode" value={subscriptionPriceModeLabel(subscription.priceMode)} />
          <DetailRow label="Created" value={formatDate(subscription.createdAt)} />
          <DetailRow label="Notes" value={subscription.notes || "-"} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Service</CardTitle>
          <CardDescription>First recurring service attached to this subscription.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subscription.service ? (
            <>
              <DetailRow label="Source" value={subscriptionServiceSourceLabel(subscription.service.sourceType)} />
              <DetailRow label="Service" value={subscription.service.serviceName} />
              <DetailRow label="Frequency" value={subscriptionFrequencyLabel(subscription.service.frequency)} />
              <DetailRow label="Quantity" value={`${subscription.service.quantity} ${subscription.service.pricingUnit}`} />
              <DetailRow label="Unit price" value={formatINR(subscription.service.unitPrice)} />
              <DetailRow label="Fulfillment" value={subscription.service.fulfillmentMode} />
              <DetailRow label="Slot" value={subscription.service.slotName || "-"} />
              <DetailRow label="Requested time" value={subscription.service.requestedTime || "-"} />
              <DetailRow label="Description" value={subscription.service.serviceDescription || "-"} />
            </>
          ) : (
            <DetailRow label="Service" value="No service attached" />
          )}
        </CardContent>
      </Card>
    </section>
  );
}
