import { CalendarClock, IndianRupee } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { DrawerBody, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

const alerts = [
  {
    Icon: CalendarClock,
    title: "Delivery reminder",
    body: "Neha Mehta's cupcake order is due for dispatch at 5:00 PM.",
  },
  {
    Icon: IndianRupee,
    title: "Payment follow-up",
    body: "Four orders still have pending collections today.",
  },
];

export function NotificationPanel() {
  return (
    <>
      <DrawerHeader>
        <DrawerTitle>Alerts & Reminders</DrawerTitle>
        <DrawerDescription>System notifications and reminders</DrawerDescription>
      </DrawerHeader>
      <DrawerBody>
        <div className="grid gap-3">
          {alerts.map(({ Icon, body, title }) => (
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
        </div>
        <div className="mt-4 rounded-lg border border-dashed border-border bg-muted p-4 text-sm text-muted-foreground">
          WhatsApp reminders and payment alerts will appear here as automations are connected.
        </div>
      </DrawerBody>
    </>
  );
}
