import { notFound } from "next/navigation";

import { MobileRouteOverlay } from "@/components/mobile/MobileRouteOverlay";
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
    <MobileRouteOverlay backHref="/payments" title="Payment details">
      <section className="mx-auto w-full max-w-3xl md:px-8 md:py-8">
        <h1 className="hidden text-3xl font-bold tracking-normal md:block">Payment details</h1>
      </section>
    </MobileRouteOverlay>
  );
}
