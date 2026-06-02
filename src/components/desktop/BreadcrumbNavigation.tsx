"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const segmentLabels: Record<string, string> = {
  customers: "Customers",
  dashboard: "Dashboard",
  categories: "Categories",
  "custom-fields": "Custom fields",
  items: "Items",
  menu: "Menu",
  organisation: "Organisation",
  orders: "Orders",
  payments: "Payments",
  profile: "Organisation",
  "prep-board": "Prep Board",
  settings: "Settings",
};

function toLabel(segment: string) {
  return (
    segmentLabels[segment] ??
    segment
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export function BreadcrumbNavigation() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length === 0) {
    return null;
  }

  const crumbs = segments.map((segment, index) => ({
    href: `/${segments.slice(0, index + 1).join("/")}`,
    label: toLabel(segment),
  }));

  return (
    <nav
      aria-label="Breadcrumb"
      className="hidden bg-background/90 px-4 py-3 md:block md:px-8"
    >
      <ol className="mx-auto flex w-full items-center gap-2 text-sm font-medium text-muted-foreground">
        <li>
          <Link className="hover:text-foreground" href="/dashboard">
            Home
          </Link>
        </li>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;

          return (
            <li className="flex items-center gap-2" key={crumb.href}>
              <ChevronRight aria-hidden="true" className="size-4" />
              {isLast ? (
                <span className="text-foreground">{crumb.label}</span>
              ) : (
                <Link className="hover:text-foreground" href={crumb.href}>
                  {crumb.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
