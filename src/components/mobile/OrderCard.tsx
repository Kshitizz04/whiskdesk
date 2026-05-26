import { formatINR } from "@/lib/utils";

interface OrderCardProps {
  customerName: string;
  items: string;
  amount: number;
  status: string;
}

export function OrderCard({ amount, customerName, items, status }: OrderCardProps) {
  return (
    <article className="rounded-lg border border-border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">{customerName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{items}</p>
        </div>
        <span className="rounded-md bg-muted px-3 py-1 text-sm font-semibold text-muted-foreground">
          {status}
        </span>
      </div>
      <p className="mt-4 text-xl font-bold">{formatINR(amount)}</p>
    </article>
  );
}
