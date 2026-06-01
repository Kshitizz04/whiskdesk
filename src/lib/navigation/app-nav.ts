import {
  ClipboardList,
  CookingPot,
  CreditCard,
  PackageCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type AppNavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
};

export const appNavItems: AppNavItem[] = [
  { href: "/prep-board", label: "Prep Board", Icon: ClipboardList },
  { href: "/orders", label: "Orders", Icon: PackageCheck },
  { href: "/subscriptions", label: "Subscriptions", Icon: CookingPot },
  { href: "/customers", label: "Customers", Icon: Users },
  { href: "/payments", label: "Payments", Icon: CreditCard },
];
