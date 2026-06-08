import { notFound } from "next/navigation";

import { SubscriptionDetailClient } from "@/components/subscriptions/SubscriptionDetailClient";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";
import { getSubscriptionCreationData, getTenantSubscription } from "@/lib/subscriptions/subscription-data";

type SubscriptionDetailPageProps = {
  params: Promise<{ subscriptionId: string }>;
};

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
  const [subscription, options] = await Promise.all([
    getTenantSubscription(subscriptionId),
    getSubscriptionCreationData(),
  ]);

  if (!subscription) {
    notFound();
  }

  if (options.status !== "authenticated") {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
        <Empty>
          <EmptyTitle>
            {options.status === "unauthenticated"
              ? "Sign in to view subscriptions"
              : options.status === "feature_disabled"
                ? "Subscriptions are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      </section>
    );
  }

  return <SubscriptionDetailClient options={options} subscription={subscription} />;
}
