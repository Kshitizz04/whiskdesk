"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSub,
} from "@/components/ui/sidebar";
import {
  organisationMenuNavGroup,
  organisationProfileNavItem,
  organisationSettingsNavItem,
  organisationSlotsNavItem,
  organisationSubscriptionPlansNavItem,
} from "@/lib/navigation/organisation-nav";
import { cn } from "@/lib/utils";
import { useTenantStore } from "@/store/tenant.store";

function isActivePath(pathname: string, href: string) {
  if (href === "/organisation/profile") {
    return pathname === "/organisation" || pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function menuLinkClasses(active: boolean) {
  return cn(
    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
    active && "bg-muted text-primary",
  );
}

function subLinkClasses(active: boolean) {
  return cn(
    "flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
    active && "bg-muted text-primary",
  );
}

export function OrganisationSidebar() {
  const pathname = usePathname();
  const enableSubscriptionPlans = useTenantStore((state) => state.settings.enableSubscriptionPlans);
  const profileActive = isActivePath(pathname, organisationProfileNavItem.href);
  const settingsActive = isActivePath(pathname, organisationSettingsNavItem.href);
  const subscriptionPlansActive = isActivePath(pathname, organisationSubscriptionPlansNavItem.href);
  const slotsActive = isActivePath(pathname, organisationSlotsNavItem.href);
  const menuActive = organisationMenuNavGroup.items.some((item) => isActivePath(pathname, item.href));
  const [menuOpen, setMenuOpen] = useState(menuActive);
  const MenuIcon = organisationMenuNavGroup.Icon;
  const ProfileIcon = organisationProfileNavItem.Icon;
  const SettingsIcon = organisationSettingsNavItem.Icon;
  const SubscriptionPlansIcon = organisationSubscriptionPlansNavItem.Icon;
  const SlotsIcon = organisationSlotsNavItem.Icon;

  return (
    <Sidebar className="sticky top-32 self-start">
      <SidebarHeader>
        <h1 className="text-xl font-bold tracking-normal text-foreground">Organisation</h1>
        <p className="mt-1 text-sm font-medium text-muted-foreground">Workspace settings</p>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Manage</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <Link className={menuLinkClasses(profileActive)} href="/organisation">
                <ProfileIcon aria-hidden="true" className="size-4" />
                <span>{organisationProfileNavItem.label}</span>
              </Link>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <Link className={menuLinkClasses(settingsActive)} href={organisationSettingsNavItem.href}>
                <SettingsIcon aria-hidden="true" className="size-4" />
                <span>{organisationSettingsNavItem.label}</span>
              </Link>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <Link className={menuLinkClasses(slotsActive)} href={organisationSlotsNavItem.href}>
                <SlotsIcon aria-hidden="true" className="size-4" />
                <span>{organisationSlotsNavItem.label}</span>
              </Link>
            </SidebarMenuItem>
            {enableSubscriptionPlans ? (
              <SidebarMenuItem>
                <Link className={menuLinkClasses(subscriptionPlansActive)} href={organisationSubscriptionPlansNavItem.href}>
                  <SubscriptionPlansIcon aria-hidden="true" className="size-4" />
                  <span>{organisationSubscriptionPlansNavItem.label}</span>
                </Link>
              </SidebarMenuItem>
            ) : null}
            <SidebarMenuItem>
              <button
                aria-controls="organisation-menu-sidebar-subnav"
                aria-expanded={menuOpen}
                className={cn("w-full cursor-pointer", menuLinkClasses(menuActive))}
                onClick={() => setMenuOpen((open) => !open)}
                type="button"
              >
                <MenuIcon aria-hidden="true" className="size-4" />
                <span>{organisationMenuNavGroup.label}</span>
                <ChevronRight
                  aria-hidden="true"
                  className={cn("ml-auto size-4 transition-transform", menuOpen && "rotate-90")}
                />
              </button>
              {menuOpen ? (
                <SidebarMenuSub id="organisation-menu-sidebar-subnav">
                  {organisationMenuNavGroup.items.map((item) => {
                    const active = isActivePath(pathname, item.href);
                    const ItemIcon = item.Icon;

                    return (
                      <SidebarMenuItem key={item.href}>
                        <Link className={subLinkClasses(active)} href={item.href}>
                          <ItemIcon aria-hidden="true" className="size-4" />
                          <span>{item.label}</span>
                        </Link>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenuSub>
              ) : null}
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
