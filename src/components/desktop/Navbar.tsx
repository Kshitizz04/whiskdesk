"use client";

import { Bell, ChefHat, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { NotificationPanel } from "@/components/NotificationPanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { useTenantStore } from "@/store/tenant.store";
import { useUIStore } from "@/store/ui.store";
import useIsDesktop from "@/hooks/useIsDesktop";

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
  const isDesktop = useIsDesktop();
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
        <div className="mx-auto flex min-h-20 w-full items-center justify-between gap-3 px-4 md:px-8">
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

          <nav className="hidden rounded-xl gap-3 p-1 md:flex">
            {dashboardNavItems.map((item) => (
              <Link
                className={cn(
                  "flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-muted-foreground transition-colors",
                  isActivePath(pathname, item.href)
                    ? "bg-muted text-primary"
                    : "hover:bg-muted hover:text-foreground",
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
              className="cursor-pointer"
              onClick={() => openModal("notifications")}
              size="icon"
              type="button"
              variant="secondary"
            >
              <Bell aria-hidden="true" className="size-5" />
            </Button>
            <Button
              aria-label="Open settings"
              className="cursor-pointer"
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

      <Drawer
        direction={isDesktop ? "right" : "bottom"}
        onOpenChange={(open) => !open && closeModal()}
        open={drawerOpen}
      >
        <DrawerContent>{isNotifications ? <NotificationPanel /> : <SettingsPanel />}</DrawerContent>
      </Drawer>
    </>
  );
}
