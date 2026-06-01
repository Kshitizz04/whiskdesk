import { notFound } from "next/navigation";

import { getTenantOrder } from "@/lib/orders/order-data";

type OrderDetailPageProps = {
  params: Promise<{ orderId: string }>;
};

export default async function OrderDetailPage({ params }: OrderDetailPageProps) {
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
