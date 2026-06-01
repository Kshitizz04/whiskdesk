"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { filterAppNavItems } from "@/lib/navigation/app-nav";
import { cn } from "@/lib/utils";
import { useTenantStore } from "@/store/tenant.store";

export function BottomNav() {
  const pathname = usePathname();
  const settings = useTenantStore((state) => state.settings);
  const navItems = filterAppNavItems(settings);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card md:hidden">
      <div className="grid" style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}>
        {navItems.map(({ href, Icon, label }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              className={cn(
                "flex min-h-18 flex-col items-center justify-center gap-1 px-2 text-center text-xs font-semibold text-muted-foreground",
                active && "text-primary",
              )}
              href={href}
              key={href}
            >
              <Icon aria-hidden="true" className="size-5" />
              <span className="leading-tight">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
