import { NewSubscriptionForm } from "@/components/subscriptions/NewSubscriptionForm";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getSubscriptionCreationData } from "@/lib/subscriptions/subscription-data";

type NewSubscriptionPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewSubscriptionPage({ searchParams }: NewSubscriptionPageProps) {
  const initialCustomerId = firstParam((await searchParams).customerId) ?? "";
  const data = await getSubscriptionCreationData();

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-5 md:px-8 md:py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-normal">New subscription</h1>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          Create the customer contract and first recurring service together.
        </p>
      </div>

      {data.status === "authenticated" ? (
        <NewSubscriptionForm data={data} initialCustomerId={initialCustomerId} />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to create subscriptions"
              : data.status === "feature_disabled"
                ? "Subscriptions are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
