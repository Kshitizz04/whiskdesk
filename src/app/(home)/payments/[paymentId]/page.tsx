import { notFound } from "next/navigation";

import { PaymentDetailClient } from "@/components/payments/PaymentDetailClient";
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

  return <PaymentDetailClient payment={payment} />;
}
