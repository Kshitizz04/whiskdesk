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
  wabaPhoneNumberId: string | null;
  createdAt: string | null;
  settings: {
    allowDelivery: boolean;
    allowPickup: boolean;
    allowDineIn: boolean;
    enableRegularOrders: boolean;
    enableRecurringProducts: boolean;
    enableSubscriptionPlans: boolean;
    defaultFulfillmentMode: "delivery" | "pickup" | "dine_in";
    timezone: string;
    currency: string;
    gstin: string | null;
    fssaiLicenseNumber: string | null;
    taxMode: "none" | "gst_regular" | "composition";
    defaultTaxRate: string | null;
  };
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
    wabaPhoneNumberId: string | null;
    createdAt: string;
    settings: TenantState["settings"];
  }) => void;
  setSettings: (settings: TenantState["settings"]) => void;
  clearTenant: () => void;
}

const defaultSettings: TenantState["settings"] = {
  allowDelivery: true,
  allowPickup: true,
  allowDineIn: false,
  enableRegularOrders: true,
  enableRecurringProducts: false,
  enableSubscriptionPlans: false,
  defaultFulfillmentMode: "delivery",
  timezone: "Asia/Kolkata",
  currency: "INR",
  gstin: null,
  fssaiLicenseNumber: null,
  taxMode: "none",
  defaultTaxRate: null,
};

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
      wabaPhoneNumberId: null,
      createdAt: null,
      settings: defaultSettings,
      setTenant: (tenant) => set(tenant),
      setSettings: (settings) => set({ settings }),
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
          wabaPhoneNumberId: null,
          createdAt: null,
          settings: defaultSettings,
        }),
    }),
    { name: "tenant-store" },
  ),
);
