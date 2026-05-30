import { OrganisationProfile } from "@/components/organisation/OrganisationProfile";
import { OrganisationMobileDirectory } from "@/components/organisation/navigation/OrganisationMobileDirectory";

export default async function OrganisationPage() {
  return (
    <>
      <OrganisationMobileDirectory />
      <div className="hidden md:block">
        <OrganisationProfile />
      </div>
    </>
  );
}
