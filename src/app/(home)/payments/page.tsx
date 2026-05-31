import { PaymentsFilters } from "@/components/payments/PaymentsFilters";
import { PaymentsTable } from "@/components/payments/PaymentsTable";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getPaymentManagementData } from "@/lib/payments/payment-data";

type PaymentsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  const data = await getPaymentManagementData(await searchParams);

  return (
    <section className="mx-auto grid w-full max-w-8xl gap-4 px-4 py-5 md:px-8 md:py-8">
      <div>
        <h1 className="text-3xl font-bold tracking-normal">Payments</h1>
        <p className="mt-1 text-sm font-semibold text-muted-foreground">
          Track customer payments and prepare them for order or subscription allocation.
        </p>
      </div>

      {data.status === "authenticated" ? (
        <div className="grid min-w-0 gap-5 md:grid-cols-[18rem_minmax(0,1fr)] md:items-start">
          <aside className="hidden rounded-lg border border-border bg-card p-4 shadow-sm md:block">
            <PaymentsFilters filters={data.filters} />
          </aside>
          <PaymentsTable
            customers={data.customers}
            filters={data.filters}
            pageCount={data.pageCount}
            payments={data.payments}
            total={data.total}
          />
        </div>
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated" ? "Sign in to view payments" : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
