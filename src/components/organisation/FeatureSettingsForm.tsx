"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  updateTenantFeatureSettings,
  type TenantInfo,
  type TenantFeatureSettingsFormState,
} from "@/actions/tenant.actions";
import { Button } from "@/components/ui/button";
import type { TenantFeatureSettings } from "@/lib/features/tenant-features";
import { useTenantStore } from "@/store/tenant.store";

const featureRows = [
  {
    description: "One-time customer orders from menu items.",
    label: "Regular orders",
    name: "enableRegularOrders",
  },
  {
    description: "Repeat deliveries for menu products such as weekly chocolate packs.",
    label: "Recurring products",
    name: "enableRecurringProducts",
  },
  {
    description: "Reusable tiffin-style plans with optional day-wise menus.",
    label: "Subscription plans",
    name: "enableSubscriptionPlans",
  },
] satisfies { description: string; label: string; name: keyof TenantFeatureSettings }[];

type FeatureSettings = TenantInfo["settings"];

export function FeatureSettingsForm({ settings }: { settings: FeatureSettings }) {
  const router = useRouter();
  const setSettings = useTenantStore((state) => state.setSettings);
  const initialState: TenantFeatureSettingsFormState = { message: "", settings };
  const [state, formAction, pending] = useActionState(updateTenantFeatureSettings, initialState);
  const activeSettings = state.settings ?? settings;

  useEffect(() => {
    if (!state.success || !state.settings) {
      return;
    }

    setSettings(state.settings);
    router.refresh();
  }, [router, setSettings, state.settings, state.success]);

  return (
    <form action={formAction} className="grid gap-4">
      <div className="grid gap-3">
        {featureRows.map((feature) => (
          <label
            className="flex min-h-16 cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-4"
            key={feature.name}
          >
            <input
              className="mt-1 size-5 accent-primary"
              defaultChecked={activeSettings[feature.name]}
              key={`${feature.name}-${activeSettings[feature.name]}`}
              name={feature.name}
              type="checkbox"
            />
            <span className="grid gap-1">
              <span className="text-sm font-bold text-foreground">{feature.label}</span>
              <span className="text-sm leading-6 text-muted-foreground">{feature.description}</span>
            </span>
          </label>
        ))}
      </div>

      {state.message ? (
        <p
          className={`rounded-md border px-3 py-2 text-sm font-semibold ${
            state.success
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {state.message}
        </p>
      ) : null}

      <Button className="w-full sm:w-fit" disabled={pending} type="submit">
        {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
        {pending ? "Saving..." : "Save feature settings"}
      </Button>
    </form>
  );
}
