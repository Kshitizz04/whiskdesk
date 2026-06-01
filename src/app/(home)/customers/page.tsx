import { CustomersFilters } from "@/components/customers/CustomersFilters";
import { CustomersTable } from "@/components/customers/CustomersTable";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getCustomerManagementData } from "@/lib/customers/customer-data";

type CustomersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CustomersPage({ searchParams }: CustomersPageProps) {
  const data = await getCustomerManagementData(await searchParams);

  return (
    <section className="mx-auto grid w-full max-w-8xl px-4 py-5 md:px-8 md:py-8">
      {data.status === "authenticated" ? (
        <div className="grid min-w-0 gap-5 md:grid-cols-[18rem_minmax(0,1fr)] md:items-start">
          <aside className="sticky top-8 hidden h-[calc(100dvh-12rem)] overflow-hidden rounded-lg border border-border bg-card shadow-sm md:block">
            <CustomersFilters
              cityOptions={data.cityOptions}
              className="h-full"
              filters={data.filters}
              stateOptions={data.stateOptions}
              tagOptions={data.tagOptions}
            />
          </aside>
          <CustomersTable
            cityOptions={data.cityOptions}
            customers={data.customers}
            filters={data.filters}
            pageCount={data.pageCount}
            stateOptions={data.stateOptions}
            tagOptions={data.tagOptions}
            total={data.total}
          />
        </div>
      ) : (
        <Empty>
          <EmptyTitle>
            {data.status === "unauthenticated" ? "Sign in to view customers" : "Tenant profile is missing"}
          </EmptyTitle>
        </Empty>
      )}
    </section>
  );
}
