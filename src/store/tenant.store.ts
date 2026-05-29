import { create } from "zustand";
import { persist } from "zustand/middleware";

interface TenantState {
  tenantId: string | null;
  businessName: string | null;
  businessImageUrl: string | null;
  ownerName: string | null;
  email: string | null;
  phone: string | null;
  plan: "free" | "pro" | null;
  planExpiresAt: string | null;
  orderCountMtd: number;
  wabaConnected: boolean;
  setTenant: (tenant: {
    tenantId: string;
    businessName: string;
    businessImageUrl: string | null;
    ownerName: string;
    email: string;
    phone: string;
    plan: "free" | "pro";
    planExpiresAt: string | null;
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
      businessImageUrl: null,
      ownerName: null,
      email: null,
      phone: null,
      plan: null,
      planExpiresAt: null,
      orderCountMtd: 0,
      wabaConnected: false,
      setTenant: (tenant) => set(tenant),
      clearTenant: () =>
        set({
          tenantId: null,
          businessName: null,
          businessImageUrl: null,
          ownerName: null,
          email: null,
          phone: null,
          plan: null,
          planExpiresAt: null,
          orderCountMtd: 0,
          wabaConnected: false,
        }),
    }),
    { name: "tenant-store" },
  ),
);
