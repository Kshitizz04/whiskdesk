import { OrganisationSettings } from "@/components/organisation/OrganisationSettings";
import { OrganisationRouteShell } from "@/components/organisation/navigation/OrganisationRouteShell";

export default function OrganisationSettingsPage() {
  return (
    <OrganisationRouteShell title="Settings">
      <OrganisationSettings />
    </OrganisationRouteShell>
  );
}
