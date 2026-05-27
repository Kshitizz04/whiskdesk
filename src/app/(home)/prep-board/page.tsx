import { OrderCard } from "@/components/mobile/OrderCard";

const sampleOrders = [
  { customerName: "Asha Rao", items: "2 sourdough loaves", amount: 640, status: "Confirmed" },
  { customerName: "Neha Mehta", items: "12 chocolate cupcakes", amount: 900, status: "Delivery" },
  { customerName: "Ritu Shah", items: "Tiffin meal plan", amount: 280, status: "Paid" },
];

export default function PrepBoardPage() {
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
