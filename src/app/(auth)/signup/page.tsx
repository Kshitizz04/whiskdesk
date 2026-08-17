import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Clock3,
  CreditCard,
  ShieldCheck,
  Store,
} from "lucide-react";

import { SignupForm } from "@/components/auth/AuthForms";
import { MarketingBrand } from "@/components/marketing/MarketingNavbar";
import { getCurrentUser } from "@/lib/auth/session";

const setupSteps = [
  { icon: Store, title: "Name your workspace", description: "Add your business details and make WhiskDesk yours." },
  { icon: ClipboardList, title: "Bring in your menu", description: "Add bakes, meals, and repeat plans at your pace." },
  { icon: Clock3, title: "Run today from one desk", description: "Keep every order, prep task, and payment in view." },
];

export default async function SignupPage() {
  const user = await getCurrentUser();

  if (user) redirect("/dashboard");

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#f5fbfa] text-primary">
      <div aria-hidden="true" className="absolute -left-28 -top-28 size-96 rounded-full bg-teal-100/60 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-40 right-0 size-[30rem] rounded-full bg-sky-100/60 blur-3xl" />

      <div className="relative mx-auto grid min-h-dvh max-w-7xl lg:grid-cols-[0.95fr_1.05fr] lg:gap-8 lg:p-5">
        <section className="relative hidden overflow-hidden rounded-[2rem] bg-[#123f69] p-10 text-white lg:flex lg:flex-col xl:p-14">
          <div aria-hidden="true" className="absolute -right-32 -top-24 size-96 rounded-full border-[70px] border-white/5" />
          <div aria-hidden="true" className="absolute -bottom-28 -left-28 size-80 rounded-full bg-teal-400/10" />

          <div className="relative flex items-center justify-between gap-4">
            <MarketingBrand inverted />
            <Link className="inline-flex w-fit items-center gap-2 text-sm font-bold text-white/75 transition hover:text-white" href="/">
              <ArrowLeft aria-hidden="true" size={17} /> Back home
            </Link>
          </div>

          <div className="relative my-auto max-w-xl py-12">
            <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-teal-200">Start free · No card needed</p>
            <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-[-0.045em] xl:text-[3.2rem]">
              Give your kitchen a calmer way to grow.
            </h1>
            <p className="mt-5 max-w-lg text-base font-medium leading-7 text-blue-100/80">
              Set up one clear workspace for orders from WhatsApp and calls, daily prep, customers, and payments.
            </p>

            <ol className="mt-9 grid gap-5">
              {setupSteps.map(({ description, icon: Icon, title }, index) => (
                <li className="relative flex gap-4" key={title}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/10 text-teal-200">
                    <Icon aria-hidden="true" size={21} />
                  </span>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-teal-200/80">Step {index + 1}</p>
                    <h2 className="mt-0.5 text-base font-extrabold">{title}</h2>
                    <p className="mt-1 text-sm font-medium leading-5 text-blue-100/65">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="relative flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-blue-100/70">
            <span className="flex items-center gap-2"><CreditCard size={16} /> No setup fee</span>
            <span className="flex items-center gap-2"><ShieldCheck size={16} /> Private by design</span>
          </div>
        </section>

        <section className="flex min-h-dvh items-center px-4 py-8 sm:px-8 lg:min-h-0 lg:border-l lg:border-[#d7e6e7] lg:px-12 xl:px-16">
          <div className="mx-auto w-full max-w-[520px]">
            <div className="flex items-center justify-between lg:hidden">
              <MarketingBrand />
              <Link aria-label="Back to home" className="grid size-11 place-items-center rounded-xl border border-border bg-white text-primary" href="/">
                <ArrowLeft aria-hidden="true" size={19} />
              </Link>
            </div>

            <div className="mt-12 lg:mt-0">
              <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent">Create your account</p>
              <h2 className="mt-3 text-3xl font-black tracking-[-0.045em] text-[#0d2854] sm:text-[2.6rem]">Set up your kitchen desk</h2>
              <p className="mt-3 text-[15px] font-medium leading-6 text-muted-foreground">
                Tell us a little about you and your food business. You can add everything else later.
              </p>
            </div>

            <SignupForm />

            <div className="mt-7 flex items-start gap-3 rounded-xl bg-white/65 p-4 text-sm text-muted-foreground ring-1 ring-border/70">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={18} />
              <p className="font-medium leading-5">No card, setup fee, or complicated onboarding. Start with the basics and build from there.</p>
            </div>

            <p className="mt-8 text-center text-sm font-medium text-muted-foreground">
              Already have an account?{" "}
              <Link className="font-extrabold text-accent transition hover:text-teal-700 hover:underline" href="/login">
                Sign in to your desk
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
