import { PaymentsWorkspace } from "@/components/payments/PaymentsWorkspace";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getPaymentManagementData } from "@/lib/payments/payment-data";

type PaymentsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  const data = await getPaymentManagementData(await searchParams);

  return (
    <section className="grid w-full px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <PaymentsWorkspace
            customers={data.customers}
            filters={data.filters}
            metrics={data.metrics}
            pageCount={data.pageCount}
            payments={data.payments}
            total={data.total}
          />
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
