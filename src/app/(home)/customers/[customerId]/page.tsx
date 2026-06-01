import { ArrowLeft, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { getTenantCustomer, type CustomerDetailAddress } from "@/lib/customers/customer-data";
import { cn, formatDate } from "@/lib/utils";

type CustomerDetailPageProps = {
  params: Promise<{ customerId: string }>;
};

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-2 text-base font-bold text-foreground">{value}</div>
    </div>
  );
}

function addressLine(address: CustomerDetailAddress) {
  return [address.line1, address.line2, address.landmark, address.city, address.state, address.pincode]
    .filter(Boolean)
    .join(", ");
}

export default async function CustomerDetailPage({ params }: CustomerDetailPageProps) {
  const { customerId } = await params;
  const customer = await getTenantCustomer(customerId);

  if (!customer) {
    notFound();
  }

  return (
    <section className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-normal">{customer.name}</h1>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">Customer details</p>
        </div>
        <Link
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-muted",
          )}
          href="/customers"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Customers
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <DetailRow
              label="Phone"
              value={
                <span className="inline-flex items-center gap-2">
                  <Phone aria-hidden="true" className="size-5 text-primary" />
                  {customer.phone}
                </span>
              }
            />
            <DetailRow label="WhatsApp" value={customer.whatsappPhone ?? "-"} />
            <DetailRow label="Created" value={formatDate(customer.createdAt)} />
            <DetailRow label="Normalized phone" value={customer.phoneNormalized} />
            <DetailRow label="Updated" value={formatDate(customer.updatedAt)} />
            <DetailRow
              label="Tags"
              value={
                customer.tags.length > 0 ? (
                  <span className="flex flex-wrap gap-1">
                    {customer.tags.map((tag) => (
                      <Badge key={tag} variant="muted">
                        {tag}
                      </Badge>
                    ))}
                  </span>
                ) : (
                  "-"
                )
              }
            />
          </div>

          {customer.notes ? (
            <div className="rounded-lg border border-border bg-background p-4">
              <p className="text-sm font-semibold text-muted-foreground">Notes</p>
              <p className="mt-2 whitespace-pre-wrap text-sm font-medium text-foreground">{customer.notes}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Addresses</CardTitle>
        </CardHeader>
        <CardContent>
          {customer.addresses.length === 0 ? (
            <Empty>
              <EmptyTitle>No addresses saved</EmptyTitle>
            </Empty>
          ) : (
            <div className="grid gap-3">
              {customer.addresses.map((address) => (
                <div className="rounded-lg border border-border bg-background p-4" key={address.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-foreground">{address.label}</h2>
                    {address.isDefault ? <Badge variant="success">Default</Badge> : null}
                  </div>
                  <p className="mt-2 flex gap-2 text-sm font-semibold text-foreground">
                    <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{addressLine(address)}</span>
                  </p>
                  <div className="mt-3 grid gap-2 text-sm font-medium text-muted-foreground sm:grid-cols-2">
                    <p>Recipient: {address.recipientName ?? "-"}</p>
                    <p>Phone: {address.phone ?? "-"}</p>
                    <p>City: {address.city ?? "-"}</p>
                    <p>State: {address.state ?? "-"}</p>
                  </div>
                  {address.deliveryInstructions ? (
                    <p className="mt-3 whitespace-pre-wrap text-sm font-medium text-muted-foreground">
                      {address.deliveryInstructions}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
