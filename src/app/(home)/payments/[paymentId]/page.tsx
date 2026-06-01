import { notFound } from "next/navigation";

import { getTenantPayment } from "@/lib/payments/payment-data";

type PaymentDetailPageProps = {
  params: Promise<{ paymentId: string }>;
};

export default async function PaymentDetailPage({ params }: PaymentDetailPageProps) {
  const { paymentId } = await params;
  const payment = await getTenantPayment(paymentId);

  if (!payment) {
    notFound();
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-3xl font-bold tracking-normal">Payment details</h1>
    </section>
  );
}
