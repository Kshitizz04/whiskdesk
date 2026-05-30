"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { appNavItems } from "@/lib/navigation/app-nav";
import { cn } from "@/lib/utils";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card md:hidden">
      <div className="grid grid-cols-4">
        {appNavItems.map(({ href, Icon, label }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              className={cn(
                "flex min-h-16 flex-col items-center justify-center gap-1 px-2 text-center text-xs font-semibold text-muted-foreground",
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
