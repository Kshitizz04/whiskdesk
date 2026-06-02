import Link from "next/link";

import { OrganisationRouteShell } from "@/components/organisation/navigation/OrganisationRouteShell";
import { SubscriptionPlansManager } from "@/components/organisation/subscriptions/SubscriptionPlansManager";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getSubscriptionPlanManagementData } from "@/lib/subscriptions/subscription-plan-data";
import { cn } from "@/lib/utils";

export default async function OrganisationSubscriptionsPage() {
  const data = await getSubscriptionPlanManagementData();

  return (
    <OrganisationRouteShell title="Subscription plans">
      {data.status === "authenticated" ? (
        <SubscriptionPlansManager plans={data.plans} />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to manage subscription plans"
              : data.status === "feature_disabled"
                ? "Subscription plans are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
          {data.status === "feature_disabled" ? (
            <Link
              className={cn(
                "inline-flex min-h-9 items-center justify-center rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90",
              )}
              href="/organisation/settings"
            >
              Open settings
            </Link>
          ) : null}
        </Empty>
      )}
    </OrganisationRouteShell>
  );
}
