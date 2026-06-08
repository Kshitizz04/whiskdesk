import { NewOrderForm } from "@/components/orders/NewOrderForm";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getOrderCreationData } from "@/lib/orders/order-data";

type NewOrderPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewOrderPage({ searchParams }: NewOrderPageProps) {
  const initialCustomerId = firstParam((await searchParams).customerId) ?? "";
  const data = await getOrderCreationData();

  return (
    <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-5 md:px-8 md:py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-normal">New order</h1>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          Create the customer, address, order, and kitchen items together.
        </p>
      </div>

      {data.status === "authenticated" ? (
        <NewOrderForm data={data} initialCustomerId={initialCustomerId} />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to create orders"
              : data.status === "feature_disabled"
                ? "Regular orders are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
