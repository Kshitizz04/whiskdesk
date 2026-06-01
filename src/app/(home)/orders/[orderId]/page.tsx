import { notFound } from "next/navigation";

import { Empty, EmptyTitle } from "@/components/ui/empty";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";
import { getTenantOrder } from "@/lib/orders/order-data";

type OrderDetailPageProps = {
  params: Promise<{ orderId: string }>;
};

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
  const access = await getTenantFeatureAccess(featurePolicies.orders);

  if (access.status === "disabled") {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
        <Empty>
          <EmptyTitle>Regular orders are disabled for this workspace</EmptyTitle>
        </Empty>
      </section>
    );
  }

  const { orderId } = await params;
  const order = await getTenantOrder(orderId);

  if (!order) {
    notFound();
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-3xl font-bold tracking-normal">Order details</h1>
    </section>
  );
}
