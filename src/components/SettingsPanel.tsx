import { BellRing, Building2, ShieldCheck } from "lucide-react";

import { LogoutButton } from "@/components/auth/LogoutButton";
import { Card, CardContent } from "@/components/ui/card";
import { DrawerBody, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

const settings = [
  {
    Icon: Building2,
    title: "Organisation profile",
    body: "Business details, team access, and workspace preferences.",
  },
  {
    Icon: BellRing,
    title: "Notification rules",
    body: "Control alerts for orders, reminders, and collections.",
  },
  {
    Icon: ShieldCheck,
    title: "Security",
    body: "Review account access and connected integrations.",
  },
];

export function SettingsPanel() {
  return (
    <>
      <DrawerHeader>
        <DrawerTitle>System Settings</DrawerTitle>
        <DrawerDescription>System configurations and settings</DrawerDescription>
      </DrawerHeader>
      <DrawerBody>
        <div className="grid gap-3">
          {settings.map(({ Icon, body, title }) => (
            <Card key={title}>
              <CardContent className="flex gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p>
                </div>
              </CardContent>
            </Card>
          ))}
          <LogoutButton />
        </div>
      </DrawerBody>
    </>
  );
}
