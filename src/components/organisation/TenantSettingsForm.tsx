"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  updateTenantSettings,
  type TenantInfo,
  type TenantSettingsFormState,
} from "@/actions/tenant.actions";
import { Button } from "@/components/ui/button";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { useTenantStore } from "@/store/tenant.store";

type TenantSettingsFormProps = {
  tenant: TenantInfo;
};

type FieldProps = {
  children: React.ReactNode;
  description?: string;
  label: string;
};

const fieldClass =
  "min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground outline-none transition-colors focus:border-primary";

const fulfillmentModeOptions: ComboboxOption[] = [
  { label: "Delivery", value: "delivery" },
  { label: "Pickup", value: "pickup" },
  { label: "Dine in", value: "dine_in" },
];

const taxModeOptions: ComboboxOption[] = [
  { label: "None", value: "none" },
  { label: "GST regular", value: "gst_regular" },
  { label: "Composition", value: "composition" },
];

function fieldDescriptionId(label: string) {
  return `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-help`;
}

function Field({ children, description, label }: FieldProps) {
  const descriptionId = description ? fieldDescriptionId(label) : undefined;

  return (
    <label className="grid gap-2">
      <span className="text-sm font-bold text-foreground">{label}</span>
      {children}
      {description ? (
        <span className="text-xs font-medium leading-5 text-muted-foreground" id={descriptionId}>
          {description}
        </span>
      ) : null}
    </label>
  );
}

function CheckboxRow({
  defaultChecked,
  description,
  label,
  name,
}: {
  defaultChecked: boolean;
  description: string;
  label: string;
  name: string;
}) {
  return (
    <label className="flex min-h-16 cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-4">
      <input className="mt-1 size-5 accent-primary" defaultChecked={defaultChecked} name={name} type="checkbox" />
      <span className="grid gap-1">
        <span className="text-sm font-bold text-foreground">{label}</span>
        <span className="text-sm leading-6 text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

function SettingsSection({
  children,
  description,
  title,
}: {
  children: React.ReactNode;
  description: string;
  title: string;
}) {
  return (
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-base font-bold tracking-normal text-foreground">{title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function TenantSettingsForm({ tenant }: TenantSettingsFormProps) {
  const router = useRouter();
  const setTenant = useTenantStore((state) => state.setTenant);
  const initialState: TenantSettingsFormState = { message: "" };
  const [state, formAction, pending] = useActionState(updateTenantSettings, initialState);
  const lastToastAtRef = useRef<number | undefined>(undefined);
  const [defaultFulfillmentMode, setDefaultFulfillmentMode] = useState(tenant.settings.defaultFulfillmentMode);
  const [taxMode, setTaxMode] = useState(tenant.settings.taxMode);

  useEffect(() => {
    if (!state.submittedAt || lastToastAtRef.current === state.submittedAt) {
      return;
    }

    lastToastAtRef.current = state.submittedAt;

    if (state.success && state.tenant) {
      setTenant(state.tenant);
      toast.success(state.message);
      router.refresh();
      return;
    }

    toast.error(state.message || "Settings could not be saved.");
  }, [router, setTenant, state.message, state.submittedAt, state.success, state.tenant]);

  return (
    <form action={formAction} className="grid gap-5">
      <SettingsSection
        description="Control which kitchen workflows are available for this tenant."
        title="Workspace features"
      >
        <div className="grid gap-3">
          <CheckboxRow
            defaultChecked={tenant.settings.enableRegularOrders}
            description="One-time customer orders from menu items."
            label="Regular orders"
            name="enableRegularOrders"
          />
          <CheckboxRow
            defaultChecked={tenant.settings.enableRecurringProducts}
            description="Repeat deliveries for menu products such as weekly boxes."
            label="Recurring products"
            name="enableRecurringProducts"
          />
          <CheckboxRow
            defaultChecked={tenant.settings.enableSubscriptionPlans}
            description="Reusable tiffin-style plans with optional day-wise menus."
            label="Subscription plans"
            name="enableSubscriptionPlans"
          />
        </div>
      </SettingsSection>

      <SettingsSection
        description="Choose the fulfillment modes shown in order and subscription flows."
        title="Fulfillment"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <CheckboxRow
            defaultChecked={tenant.settings.allowDelivery}
            description="Customers can receive orders by delivery."
            label="Delivery"
            name="allowDelivery"
          />
          <CheckboxRow
            defaultChecked={tenant.settings.allowPickup}
            description="Customers can collect orders themselves."
            label="Pickup"
            name="allowPickup"
          />
          <CheckboxRow
            defaultChecked={tenant.settings.allowDineIn}
            description="Orders can be marked for dine in."
            label="Dine in"
            name="allowDineIn"
          />
        </div>
        <Field label="Default fulfillment mode">
          <input name="defaultFulfillmentMode" type="hidden" value={defaultFulfillmentMode} />
          <Combobox
            onValueChange={(value) =>
              setDefaultFulfillmentMode(value as typeof defaultFulfillmentMode)
            }
            options={fulfillmentModeOptions}
            searchPlaceholder="Search modes..."
            value={defaultFulfillmentMode}
          />
        </Field>
      </SettingsSection>

      <SettingsSection
        description="Regional and tax defaults used when creating operational records."
        title="Regional and tax"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="GSTIN">
            <input className={fieldClass} defaultValue={tenant.settings.gstin ?? ""} maxLength={40} name="gstin" type="text" />
          </Field>
          <Field label="FSSAI license number">
            <input
              className={fieldClass}
              defaultValue={tenant.settings.fssaiLicenseNumber ?? ""}
              maxLength={40}
              name="fssaiLicenseNumber"
              type="text"
            />
          </Field>
          <Field label="Tax mode">
            <input name="taxMode" type="hidden" value={taxMode} />
            <Combobox
              onValueChange={(value) => setTaxMode(value as typeof taxMode)}
              options={taxModeOptions}
              searchPlaceholder="Search tax modes..."
              value={taxMode}
            />
          </Field>
          <Field label="Default tax rate">
            <input
              className={fieldClass}
              defaultValue={tenant.settings.defaultTaxRate ?? ""}
              max={100}
              min={0}
              name="defaultTaxRate"
              step="0.01"
              type="number"
            />
          </Field>
        </div>
      </SettingsSection>

      <div className="sticky bottom-4 sm:mr-4 z-10 flex justify-end">
        <Button className="w-full shadow-lg sm:w-fit" disabled={pending} type="submit">
          {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Save aria-hidden="true" className="size-4" />}
          {pending ? "Saving..." : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
