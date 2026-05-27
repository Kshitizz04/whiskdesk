"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useTenantInfoQuery } from "@/queries/use-tenants";
import { useTenantStore } from "@/store/tenant.store";

export function AuthTenantSession() {
  const router = useRouter();
  const clearTenant = useTenantStore((state) => state.clearTenant);
  const tenantQuery = useTenantInfoQuery();

  useEffect(() => {
    if (tenantQuery.data?.status === "unauthenticated") {
      clearTenant();
      router.replace("/login");
      router.refresh();
      return;
    }

    if (tenantQuery.data?.status === "missing_tenant") {
      clearTenant();
      router.replace("/");
    }
  }, [clearTenant, router, tenantQuery.data?.status]);

  return null;
}
