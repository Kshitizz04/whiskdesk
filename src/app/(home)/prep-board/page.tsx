import { OrderCard } from "@/components/mobile/OrderCard";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { featurePolicies } from "@/lib/features/tenant-features";
import { getTenantFeatureAccess } from "@/lib/features/tenant-feature-access";

const sampleOrders = [
  { customerName: "Asha Rao", items: "2 sourdough loaves", amount: 640, status: "Confirmed" },
  { customerName: "Neha Mehta", items: "12 chocolate cupcakes", amount: 900, status: "Delivery" },
  { customerName: "Ritu Shah", items: "Tiffin meal plan", amount: 280, status: "Paid" },
];

export default async function PrepBoardPage() {
  const access = await getTenantFeatureAccess(featurePolicies.prepBoard);

  if (access.status === "disabled") {
    return (
      <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
        <Empty>
          <EmptyTitle>Prep board is disabled until orders or subscriptions are enabled</EmptyTitle>
        </Empty>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <header>
        <p className="text-sm font-semibold text-muted-foreground">Prep Board</p>
        <h1 className="mt-1 text-3xl font-bold tracking-normal">Kitchen queue</h1>
      </header>
      <div className="grid gap-3">
        {sampleOrders.map((order) => (
          <OrderCard key={order.customerName} {...order} />
        ))}
      </div>
    </section>
  );
}
