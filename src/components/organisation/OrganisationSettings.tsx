import { getTenantInfo } from "@/actions/tenant.actions";
import { TenantSettingsForm } from "@/components/organisation/TenantSettingsForm";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export async function OrganisationSettings() {
  const tenantResult = await getTenantInfo();

  if (tenantResult.status !== "authenticated") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Settings</CardTitle>
          <CardDescription>Sign in to update organisation settings.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return <TenantSettingsForm tenant={tenantResult.tenant} />;
}
