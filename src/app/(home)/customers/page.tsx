import { CustomersWorkspace } from "@/components/customers/CustomersWorkspace";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getCustomerManagementData } from "@/lib/customers/customer-data";

type CustomersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CustomersPage({
  searchParams,
}: CustomersPageProps) {
  const data = await getCustomerManagementData(await searchParams);

  return (
    <section className="grid w-full px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <CustomersWorkspace
          cityOptions={data.cityOptions}
          customers={data.customers}
          filters={data.filters}
          metrics={data.metrics}
          pageCount={data.pageCount}
          stateOptions={data.stateOptions}
          tagOptions={data.tagOptions}
          total={data.total}
        />
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated"
              ? "Sign in to view customers"
              : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
