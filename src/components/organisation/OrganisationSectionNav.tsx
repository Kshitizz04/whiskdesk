"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const organisationNavItems = [
  { href: "/organisation", label: "Your Organisation" },
  { href: "/organisation/menu", label: "Your Menu" },
];

function isActivePath(pathname: string, href: string) {
  if (href === "/organisation") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function OrganisationSectionNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Organisation sections">
      <div className="flex gap-2 overflow-x-auto pb-2 md:hidden">
        {organisationNavItems.map((item) => {
          const active = isActivePath(pathname, item.href);

          return (
            <Link
              className={cn(
                "flex min-h-11 shrink-0 items-center rounded-full border border-border px-4 text-sm font-bold text-muted-foreground transition-colors",
                active ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted hover:text-foreground",
              )}
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="hidden rounded-xl border border-border bg-card p-2 shadow-sm md:grid">
        {organisationNavItems.map((item) => {
          const active = isActivePath(pathname, item.href);

          return (
            <Link
              className={cn(
                "flex min-h-11 items-center rounded-lg px-3 text-sm font-bold text-muted-foreground transition-colors",
                active ? "bg-muted text-primary" : "hover:bg-muted hover:text-foreground",
              )}
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
