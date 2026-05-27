"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { getTenantInfo } from "@/actions/tenant.actions";
import { useTenantStore } from "@/store/tenant.store";

export const tenantQueryKey = ["tenant"] as const;

export function useTenantInfoQuery() {
  const setTenant = useTenantStore((state) => state.setTenant);
  const clearTenant = useTenantStore((state) => state.clearTenant);
  const query = useQuery({
    queryKey: tenantQueryKey,
    queryFn: getTenantInfo,
    refetchOnMount: "always",
    refetchOnReconnect: true,
  });

  useEffect(() => {
    if (query.data?.status === "authenticated") {
      setTenant(query.data.tenant);
      return;
    }

    if (query.data?.status === "missing_tenant" || query.data?.status === "unauthenticated") {
      clearTenant();
    }
  }, [clearTenant, query.data?.status, query.data?.tenant, setTenant]);

  return query;
}
