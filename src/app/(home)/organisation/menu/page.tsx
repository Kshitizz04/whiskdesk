import { MenuManager } from "@/components/organisation/menu/MenuManager";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getMenuManagementData } from "@/lib/menu/menu-data";

export default async function OrganisationMenuPage() {
  const menuData = await getMenuManagementData();

  if (menuData.status !== "authenticated") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Menu</CardTitle>
          <CardDescription>Sign in to manage menu items, categories, and custom fields.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <MenuManager
      categories={menuData.categories}
      customFields={menuData.customFields}
      items={menuData.items}
    />
  );
}
