import { NewSubscriptionForm } from "@/components/subscriptions/NewSubscriptionForm";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getSubscriptionCreationData } from "@/lib/subscriptions/subscription-data";

export default async function NewSubscriptionPage() {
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
        <NewSubscriptionForm data={data} />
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
