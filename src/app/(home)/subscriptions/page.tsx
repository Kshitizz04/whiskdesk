import { Card, CardContent } from "@/components/ui/card";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";

export default async function SubscriptionsPage() {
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

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-3xl font-bold tracking-normal">Subscriptions</h1>
      <Card className="mt-5">
        <CardContent className="p-5">
          <p className="text-muted-foreground">Subscription workflows will connect here.</p>
        </CardContent>
      </Card>
    </section>
  );
}
