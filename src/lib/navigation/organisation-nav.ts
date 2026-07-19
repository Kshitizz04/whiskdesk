import {
  Building2,
  CalendarDays,
  Clock3,
  ListTree,
  PanelsTopLeft,
  Settings2,
  Tags,
  type LucideIcon,
} from "lucide-react";

export type OrganisationMenuSection = "items" | "categories" | "custom-fields";

export type OrganisationNavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
};

export type OrganisationNavGroup = {
  label: string;
  Icon: LucideIcon;
  items: OrganisationNavItem[];
};

export const organisationProfileNavItem: OrganisationNavItem = {
  href: "/organisation/profile",
  label: "Organisation",
  Icon: Building2,
};

export const organisationSettingsNavItem: OrganisationNavItem = {
  href: "/organisation/settings",
  label: "Settings",
  Icon: Settings2,
};

export const organisationSubscriptionPlansNavItem: OrganisationNavItem = {
  href: "/organisation/subscriptions",
  label: "Subscription plans",
  Icon: CalendarDays,
};

export const organisationSlotsNavItem: OrganisationNavItem = {
  href: "/organisation/slots",
  label: "Fulfillment slots",
  Icon: Clock3,
};

export const organisationMenuNavGroup: OrganisationNavGroup = {
  label: "Menu",
  Icon: PanelsTopLeft,
  items: [
    { href: "/organisation/menu/items", label: "Items", Icon: ListTree },
    { href: "/organisation/menu/categories", label: "Categories", Icon: Tags },
    { href: "/organisation/menu/custom-fields", label: "Custom fields", Icon: PanelsTopLeft },
  ],
};

export const organisationNavItems = [
  organisationProfileNavItem,
  organisationSettingsNavItem,
  organisationSlotsNavItem,
  organisationSubscriptionPlansNavItem,
  ...organisationMenuNavGroup.items,
];

export function organisationMenuHrefForSection(section: OrganisationMenuSection) {
  return `/organisation/menu/${section}`;
}
