import { SubscriptionsFilters } from "@/components/subscriptions/SubscriptionsFilters";
import { SubscriptionsTable } from "@/components/subscriptions/SubscriptionsTable";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getSubscriptionManagementData } from "@/lib/subscriptions/subscription-data";

type SubscriptionsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SubscriptionsPage({ searchParams }: SubscriptionsPageProps) {
  const data = await getSubscriptionManagementData(await searchParams);

  return (
    <section className="mx-auto grid w-full max-w-8xl px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <div className="grid min-w-0 gap-5 md:grid-cols-[18rem_minmax(0,1fr)] md:items-start">
          <aside className="sticky top-8 hidden h-[calc(100dvh-12rem)] overflow-hidden rounded-lg border border-border bg-card shadow-sm md:block">
            <SubscriptionsFilters className="h-full" filters={data.filters} />
          </aside>
          <SubscriptionsTable
            filters={data.filters}
            pageCount={data.pageCount}
            subscriptions={data.subscriptions}
            total={data.total}
          />
        </div>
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
