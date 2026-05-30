import { MenuManager } from "@/components/organisation/menu/MenuManager";
import { OrganisationRouteShell } from "@/components/organisation/navigation/OrganisationRouteShell";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMenuManagementData } from "@/lib/menu/menu-data";
import type { OrganisationMenuSection } from "@/lib/navigation/organisation-nav";

type MenuSectionPageProps = {
  section: OrganisationMenuSection;
  title: string;
};

export async function MenuSectionPage({ section, title }: MenuSectionPageProps) {
  const menuData = await getMenuManagementData();

  if (menuData.status !== "authenticated") {
    return (
      <OrganisationRouteShell title={title}>
        <Card>
          <CardHeader>
            <CardTitle>Your Menu</CardTitle>
            <CardDescription>Sign in to manage menu items, categories, and custom fields.</CardDescription>
          </CardHeader>
        </Card>
      </OrganisationRouteShell>
    );
  }

  return (
    <OrganisationRouteShell title={title}>
      <MenuManager
        categories={menuData.categories}
        customFields={menuData.customFields}
        items={menuData.items}
        section={section}
      />
    </OrganisationRouteShell>
  );
}
