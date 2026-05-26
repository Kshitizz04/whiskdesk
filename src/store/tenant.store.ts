import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TenantState {
  tenantId: string | null;
  businessName: string | null;
  plan: "free" | "pro" | null;
  orderCountMtd: number;
  wabaConnected: boolean;
  setTenant: (tenant: {
    tenantId: string;
    businessName: string;
    plan: "free" | "pro";
    orderCountMtd: number;
    wabaConnected: boolean;
  }) => void;
  clearTenant: () => void;
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set) => ({
      tenantId: null,
      businessName: null,
      plan: null,
      orderCountMtd: 0,
      wabaConnected: false,
      setTenant: (tenant) => set(tenant),
      clearTenant: () =>
        set({
          tenantId: null,
          businessName: null,
          plan: null,
          orderCountMtd: 0,
          wabaConnected: false,
        }),
    }),
    { name: "tenant-store" },
  ),
);
