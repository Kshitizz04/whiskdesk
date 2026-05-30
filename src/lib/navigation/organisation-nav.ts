import {
  Building2,
  ListTree,
  PanelsTopLeft,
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
  label: "Your Organisation",
  Icon: Building2,
};

export const organisationMenuNavGroup: OrganisationNavGroup = {
  label: "Your Menu",
  Icon: PanelsTopLeft,
  items: [
    { href: "/organisation/menu/items", label: "Items", Icon: ListTree },
    { href: "/organisation/menu/categories", label: "Categories", Icon: Tags },
    { href: "/organisation/menu/custom-fields", label: "Custom fields", Icon: PanelsTopLeft },
  ],
};

export const organisationNavItems = [
  organisationProfileNavItem,
  ...organisationMenuNavGroup.items,
];

export function organisationMenuHrefForSection(section: OrganisationMenuSection) {
  return `/organisation/menu/${section}`;
}
