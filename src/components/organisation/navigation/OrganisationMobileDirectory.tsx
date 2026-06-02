import { MobileDirectoryList } from "@/components/mobile/MobileDirectoryList";
import {
  organisationMenuNavGroup,
  organisationProfileNavItem,
  organisationSettingsNavItem,
} from "@/lib/navigation/organisation-nav";

export function OrganisationMobileDirectory() {
  return (
    <div className="grid gap-5 md:hidden">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold tracking-normal text-foreground">Organisation</h1>
        <p className="text-sm font-medium text-muted-foreground">Manage workspace details and menu setup.</p>
      </header>

      <MobileDirectoryList
        groups={[
          {
            description: "Items, categories, and custom fields",
            Icon: organisationMenuNavGroup.Icon,
            items: organisationMenuNavGroup.items,
            label: organisationMenuNavGroup.label,
          },
        ]}
        items={[
          {
            description: "Business details and workspace status",
            href: organisationProfileNavItem.href,
            Icon: organisationProfileNavItem.Icon,
            label: organisationProfileNavItem.label,
          },
          {
            description: "Workflows, tax, and fulfillment",
            href: organisationSettingsNavItem.href,
            Icon: organisationSettingsNavItem.Icon,
            label: organisationSettingsNavItem.label,
          },
        ]}
      />
    </div>
  );
}
