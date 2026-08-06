import { SubscriptionsWorkspace } from "@/components/subscriptions/SubscriptionsWorkspace";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getSubscriptionManagementData } from "@/lib/subscriptions/subscription-data";

type SubscriptionsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SubscriptionsPage({ searchParams }: SubscriptionsPageProps) {
  const data = await getSubscriptionManagementData(await searchParams);

  return (
    <section className="grid w-full px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <SubscriptionsWorkspace filters={data.filters} metrics={data.metrics} pageCount={data.pageCount} subscriptions={data.subscriptions} total={data.total} />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to view subscriptions"
              : data.status === "feature_disabled"
                ? "Subscriptions are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
