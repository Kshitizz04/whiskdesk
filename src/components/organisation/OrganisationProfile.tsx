import { BadgeCheck, BadgeX, CalendarClock, PackageCheck } from "lucide-react";

import { getTenantInfo } from "@/actions/tenant.actions";
import { ImageUpload } from "@/components/media/ImageUpload";
import { FeatureSettingsForm } from "@/components/organisation/FeatureSettingsForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <div className="mt-2 text-base font-bold text-foreground">{value}</div>
    </div>
  );
}

function formatPlan(plan: "free" | "pro") {
  return plan === "pro" ? "Pro" : "Free";
}

export async function OrganisationProfile() {
  const tenantResult = await getTenantInfo();

  if (tenantResult.status !== "authenticated") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Organisation</CardTitle>
          <CardDescription>Sign in to view organisation details.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const { tenant } = tenantResult;

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Your Organisation</CardTitle>
          <CardDescription>Read-only business details for this workspace.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <ImageUpload
            alt={`${tenant.businessName} business image`}
            label="Business image"
            ownerType="tenant"
            usage="business_image"
            value={tenant.businessImageUrl}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <DetailRow label="Business name" value={tenant.businessName} />
            <DetailRow label="Owner name" value={tenant.ownerName} />
            <DetailRow label="Email" value={tenant.email} />
            <DetailRow label="Phone" value={tenant.phone} />
            <DetailRow
              label="WhatsApp"
              value={
                <span className="inline-flex items-center gap-2">
                  {tenant.wabaConnected ? (
                    <BadgeCheck aria-hidden="true" className="size-5 text-emerald-600" />
                  ) : (
                    <BadgeX aria-hidden="true" className="size-5 text-amber-600" />
                  )}
                  {tenant.wabaConnected ? "Connected" : "Not connected"}
                </span>
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plan details</CardTitle>
          <CardDescription>Subscription management will be added here later.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <DetailRow label="Current plan" value={formatPlan(tenant.plan)} />
          <DetailRow
            label="Orders this month"
            value={
              <span className="inline-flex items-center gap-2">
                <PackageCheck aria-hidden="true" className="size-5 text-primary" />
                {tenant.orderCountMtd}
              </span>
            }
          />
          <DetailRow
            label="Plan expiry"
            value={
              <span className="inline-flex items-center gap-2">
                <CalendarClock aria-hidden="true" className="size-5 text-muted-foreground" />
                {tenant.planExpiresAt ? formatDate(tenant.planExpiresAt) : "No expiry"}
              </span>
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Workspace features</CardTitle>
          <CardDescription>Choose the workflows this kitchen should see and use.</CardDescription>
        </CardHeader>
        <CardContent>
          <FeatureSettingsForm settings={tenant.settings} />
        </CardContent>
      </Card>
    </div>
  );
}
