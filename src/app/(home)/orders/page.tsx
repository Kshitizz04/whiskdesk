import { OrdersFilters } from "@/components/orders/OrdersFilters";
import { OrdersTable } from "@/components/orders/OrdersTable";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getOrderManagementData } from "@/lib/orders/order-data";

type OrdersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const data = await getOrderManagementData(await searchParams);

  return (
    <section className="mx-auto grid w-full max-w-8xl px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <div className="grid min-w-0 gap-5 md:grid-cols-[18rem_minmax(0,1fr)] md:items-start">
          <aside className="sticky top-8 hidden h-[calc(100dvh-12rem)] overflow-hidden rounded-lg border border-border bg-card shadow-sm md:block">
            <OrdersFilters className="h-full" filters={data.filters} slots={data.slots} />
          </aside>
          <OrdersTable
            filters={data.filters}
            orders={data.orders}
            pageCount={data.pageCount}
            slots={data.slots}
            total={data.total}
          />
        </div>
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
