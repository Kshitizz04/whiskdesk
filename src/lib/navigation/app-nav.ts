import {
  ClipboardList,
  CookingPot,
  CreditCard,
  PackageCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  featurePolicies,
  isTenantFeaturePolicyEnabled,
  type TenantFeaturePolicy,
  type TenantFeatureSettings,
} from "@/lib/features/tenant-features";

export type AppNavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  featurePolicy?: TenantFeaturePolicy;
};

export const appNavItems: AppNavItem[] = [
  { href: "/prep-board", label: "Prep Board", Icon: ClipboardList, featurePolicy: featurePolicies.prepBoard },
  { href: "/orders", label: "Orders", Icon: PackageCheck, featurePolicy: featurePolicies.orders },
  { href: "/subscriptions", label: "Subscriptions", Icon: CookingPot, featurePolicy: featurePolicies.subscriptions },
  { href: "/customers", label: "Customers", Icon: Users },
  { href: "/payments", label: "Payments", Icon: CreditCard },
];

export function filterAppNavItems(settings: TenantFeatureSettings) {
  return appNavItems.filter((item) => isTenantFeaturePolicyEnabled(settings, item.featurePolicy));
}
