"use client";

import { MobileDirectoryList } from "@/components/mobile/MobileDirectoryList";
import {
  organisationMenuNavGroup,
  organisationProfileNavItem,
  organisationSettingsNavItem,
  organisationSlotsNavItem,
  organisationSubscriptionPlansNavItem,
} from "@/lib/navigation/organisation-nav";
import { useTenantStore } from "@/store/tenant.store";

export function OrganisationMobileDirectory() {
  const enableSubscriptionPlans = useTenantStore((state) => state.settings.enableSubscriptionPlans);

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
          {
            description: "Create the time windows used for delivery, pickup, and prep",
            href: organisationSlotsNavItem.href,
            Icon: organisationSlotsNavItem.Icon,
            label: organisationSlotsNavItem.label,
          },
          ...(enableSubscriptionPlans
            ? [
                {
                  description: "Reusable tiffin and meal plans",
                  href: organisationSubscriptionPlansNavItem.href,
                  Icon: organisationSubscriptionPlansNavItem.Icon,
                  label: organisationSubscriptionPlansNavItem.label,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}
