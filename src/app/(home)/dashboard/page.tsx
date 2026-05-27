import { Activity, IndianRupee, PackageCheck, Users } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const metrics = [
  {
    Icon: PackageCheck,
    label: "Orders today",
    value: "18",
    detail: "6 ready for delivery",
    tone: "text-primary",
  },
  {
    Icon: IndianRupee,
    label: "Payments due",
    value: "₹12.4k",
    detail: "4 pending collections",
    tone: "text-amber-600",
  },
  {
    Icon: Users,
    label: "Active customers",
    value: "142",
    detail: "9 repeat orders this week",
    tone: "text-emerald-600",
  },
];

const activity = [
  "Neha Mehta moved to delivery queue",
  "Asha Rao paid ₹640 for sourdough order",
  "Ritu Shah confirmed tomorrow's tiffin plan",
];

export default function DashboardPage() {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-muted-foreground">Dashboard</p>
        <h1 className="text-3xl font-bold tracking-normal text-foreground">Workspace overview</h1>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {metrics.map(({ Icon, detail, label, tone, value }) => (
          <Card key={label}>
            <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
              <div>
                <CardDescription>{label}</CardDescription>
                <CardTitle className="mt-2 text-3xl">{value}</CardTitle>
              </div>
              <span className="grid size-11 place-items-center rounded-lg bg-muted">
                <Icon aria-hidden="true" className={tone} size={22} />
              </span>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-medium text-muted-foreground">{detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardDescription>Prep health</CardDescription>
            <CardTitle>Today&apos;s operation</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {[
              ["Confirmed", "10", "bg-emerald-50 text-emerald-700"],
              ["In prep", "5", "bg-amber-50 text-amber-700"],
              ["Delayed", "1", "bg-red-50 text-red-700"],
            ].map(([label, value, className]) => (
              <div className="rounded-lg border border-border bg-background p-4" key={label}>
                <p className="text-sm font-semibold text-muted-foreground">{label}</p>
                <p className="mt-3 text-2xl font-bold">{value}</p>
                <span className={`mt-3 inline-flex rounded-md px-2 py-1 text-xs font-bold ${className}`}>
                  Live
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Recent activity</CardDescription>
            <CardTitle className="flex items-center gap-2">
              <Activity aria-hidden="true" className="size-5 text-primary" />
              Updates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {activity.map((item) => (
                <div className="rounded-lg border border-border bg-background p-3 text-sm" key={item}>
                  {item}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
