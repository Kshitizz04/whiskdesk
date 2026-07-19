import { OrdersWorkspace } from "@/components/orders/OrdersWorkspace";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getOrderManagementData } from "@/lib/orders/order-data";

type OrdersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const data = await getOrderManagementData(await searchParams);

  return (
    <section className="grid w-full px-4 py-5 md:px-8 md:py-6">
      {data.status === "authenticated" ? (
        <OrdersWorkspace filters={data.filters} metrics={data.metrics} orders={data.orders} pageCount={data.pageCount} slots={data.slots} total={data.total} />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to view orders"
              : data.status === "feature_disabled"
                ? "Regular orders are disabled for this workspace"
                : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
