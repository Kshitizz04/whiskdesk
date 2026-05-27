"use client";

import { LogOut } from "lucide-react";

import { logout } from "@/actions/auth.actions";
import { Button } from "@/components/ui/button";
import { useTenantStore } from "@/store/tenant.store";

export function LogoutButton() {
  const clearTenant = useTenantStore((state) => state.clearTenant);

  return (
    <form action={logout} onSubmit={clearTenant}>
      <Button className="w-full justify-start" type="submit" variant="outline">
        <LogOut aria-hidden="true" className="size-4" />
        Sign out
      </Button>
    </form>
  );
}
