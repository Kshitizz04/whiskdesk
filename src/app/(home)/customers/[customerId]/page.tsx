import { notFound } from "next/navigation";

import { CustomerDetailClient } from "@/components/customers/CustomerDetailClient";
import { getTenantCustomer } from "@/lib/customers/customer-data";

type CustomerDetailPageProps = {
  params: Promise<{ customerId: string }>;
};

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { customerId } = await params;
  const customer = await getTenantCustomer(customerId);

  if (!customer) {
    notFound();
  }

  return <CustomerDetailClient customer={customer} />;
}
