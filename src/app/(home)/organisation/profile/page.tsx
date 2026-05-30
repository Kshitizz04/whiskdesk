import { OrganisationProfile } from "@/components/organisation/OrganisationProfile";
import { OrganisationRouteShell } from "@/components/organisation/navigation/OrganisationRouteShell";

export default function OrganisationProfilePage() {
  return (
    <OrganisationRouteShell title="Your Organisation">
      <OrganisationProfile />
    </OrganisationRouteShell>
  );
}
