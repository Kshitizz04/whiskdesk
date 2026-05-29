import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ClipboardList, MessageCircle, PackageCheck, Smartphone } from "lucide-react";

import logoText from "@/assets/logo-text.png";

const features = [
  {
    Icon: ClipboardList,
    title: "Flat order flow",
    body: "Quickly see what needs cooking, packing, or delivery.",
  },
  {
    Icon: PackageCheck,
    title: "Product memory",
    body: "Keep repeat items and prices ready for new orders.",
  },
  {
    Icon: MessageCircle,
    title: "WhatsApp-ready",
    body: "Designed for customer conversations and reminders.",
  },
];

export default function Home() {
  return (
    <main className="min-h-dvh bg-background">
      <section className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link className="relative h-12 w-36 shrink-0" href="/" aria-label="WhiskDesk home">
            <Image
              alt="WhiskDesk"
              className="object-contain object-left"
              fill
              priority
              sizes="144px"
              src={logoText}
            />
          </Link>
          <Link className="text-sm font-bold text-primary" href="/login">
            Sign in
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-10 md:grid-cols-[1.05fr_0.95fr] md:py-14">
          <div>
            <p className="inline-flex rounded-md bg-muted px-3 py-2 text-sm font-bold text-muted-foreground">
              Built for home bakers and tiffin kitchens
            </p>
            <h1 className="mt-5 max-w-3xl text-4xl font-black leading-tight text-foreground sm:text-5xl">
              Run today&apos;s orders without losing track of customers, prep, or payments.
            </h1>
            <p className="mt-5 max-w-2xl text-lg font-medium leading-8 text-muted-foreground">
              WhiskDesk gives small food businesses a mobile-first kitchen queue, simple order
              tracking, customer records, and WhatsApp-ready workflows.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-5 text-base font-bold text-primary-foreground"
                href="/signup"
              >
                Get started
                <ArrowRight aria-hidden="true" size={19} />
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-md border border-border bg-card px-5 text-base font-bold text-foreground"
                href="/login"
              >
                I already have an account
              </Link>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-muted p-4 shadow-sm">
            <div className="rounded-md bg-card p-4">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="text-sm font-bold text-muted-foreground">Today</p>
                  <h2 className="mt-1 text-2xl font-black">Kitchen queue</h2>
                </div>
                <Smartphone aria-hidden="true" className="text-accent" size={28} />
              </div>
              <div className="mt-4 grid gap-3">
                {[
                  ["Asha Rao", "2 sourdough loaves", "Confirmed"],
                  ["Neha Mehta", "12 chocolate cupcakes", "Delivery"],
                  ["Ritu Shah", "Tiffin meal plan", "Paid"],
                ].map(([name, items, status]) => (
                  <div className="rounded-md border border-border p-4" key={name}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{name}</p>
                        <p className="mt-1 text-sm font-medium text-muted-foreground">{items}</p>
                      </div>
                      <span className="rounded-md bg-muted px-2 py-1 text-xs font-bold text-muted-foreground">
                        {status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 pb-8 md:grid-cols-3">
          {features.map(({ Icon, body, title }) => (
            <div className="rounded-lg border border-border bg-card p-4" key={title}>
              <Icon aria-hidden="true" className="text-accent" size={24} />
              <h3 className="mt-3 text-lg font-black">{title}</h3>
              <p className="mt-2 text-sm font-medium leading-6 text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
