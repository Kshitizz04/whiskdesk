import { FulfillmentSlotsManager } from "@/components/organisation/slots/FulfillmentSlotsManager";
import { OrganisationRouteShell } from "@/components/organisation/navigation/OrganisationRouteShell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getFulfillmentSlotManagementData } from "@/lib/fulfillment/slot-data";

export default async function OrganisationSlotsPage() {
  const data = await getFulfillmentSlotManagementData();

  return (
    <OrganisationRouteShell title="Fulfillment slots">
      {data.status === "authenticated" ? <FulfillmentSlotsManager slots={data.slots} /> : (
        <Card><CardHeader><CardTitle>Fulfillment slots</CardTitle><CardDescription>Sign in to manage scheduling slots.</CardDescription></CardHeader></Card>
      )}
    </OrganisationRouteShell>
  );
}
