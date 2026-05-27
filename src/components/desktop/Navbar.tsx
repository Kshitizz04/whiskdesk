"use client";

import { Bell, ChefHat, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTenantStore } from "@/store/tenant.store";
import { useUIStore } from "@/store/ui.store";

export const dashboardNavItems = [
  { href: "/prep-board", label: "Prep Board" },
  { href: "/orders", label: "Orders" },
  { href: "/customers", label: "Customers" },
  { href: "/payments", label: "Payments" },
];

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  const pathname = usePathname();
  const { businessName } = useTenantStore();
  const { activeModal, closeModal, openModal } = useUIStore();

  const tenantName = businessName ?? "Design Ascetic";
  const tenantEmail = "asceticdesign@gmail.com";
  const initials = tenantName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const drawerOpen = activeModal === "notifications" || activeModal === "settings";
  const isNotifications = activeModal === "notifications";

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex min-h-20 w-full max-w-7xl items-center justify-between gap-3 px-4 md:px-8">
          <Link
            aria-label="Go to dashboard"
            className="flex min-h-12 items-center gap-3 rounded-xl pr-2 text-foreground"
            href="/dashboard"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <ChefHat aria-hidden="true" className="size-6" />
            </span>
            <span className="hidden text-lg font-bold tracking-normal lg:inline">WhiskDesk</span>
          </Link>

          <nav className="hidden rounded-xl border border-border bg-muted p-1 md:flex">
            {dashboardNavItems.map((item) => (
              <Link
                className={cn(
                  "flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold text-muted-foreground transition-colors",
                  isActivePath(pathname, item.href)
                    ? "bg-card text-primary shadow-sm"
                    : "hover:bg-card hover:text-foreground",
                )}
                href={item.href}
                key={item.href}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button
              aria-label="Open notifications"
              onClick={() => openModal("notifications")}
              size="icon"
              type="button"
              variant="secondary"
            >
              <Bell aria-hidden="true" className="size-5" />
            </Button>
            <Button
              aria-label="Open settings"
              onClick={() => openModal("settings")}
              size="icon"
              type="button"
              variant="secondary"
            >
              <Settings aria-hidden="true" className="size-5" />
            </Button>
            <Link
              aria-label="Open organisation"
              className="flex min-h-12 items-center gap-3 rounded-xl px-1.5 text-foreground transition-colors hover:bg-muted"
              href="/organisation"
            >
              <Avatar>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden min-w-0 lg:block">
                <span className="block max-w-40 truncate text-sm font-bold">{tenantName}</span>
                <span className="block max-w-40 truncate text-xs text-muted-foreground">{tenantEmail}</span>
              </span>
            </Link>
          </div>
        </div>
      </header>

      <Sheet onOpenChange={(open) => !open && closeModal()} open={drawerOpen}>
        <SheetContent onClose={closeModal}>
          <SheetHeader>
            <SheetDescription>{isNotifications ? "Notifications" : "Settings"}</SheetDescription>
            <SheetTitle>{isNotifications ? "Latest updates" : "Workspace settings"}</SheetTitle>
          </SheetHeader>
          <Card className="mt-8">
            <CardContent className="p-5 text-sm text-muted-foreground">
              {isNotifications
                ? "Notifications will appear here as orders, payments, and customer activity changes."
                : "Settings shortcuts for your workspace will appear here."}
            </CardContent>
          </Card>
        </SheetContent>
      </Sheet>
    </>
  );
}
