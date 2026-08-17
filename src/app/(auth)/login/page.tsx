import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ChefHat,
  Clock3,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";

import { LoginForm } from "@/components/auth/AuthForms";
import { MarketingBrand } from "@/components/marketing/MarketingNavbar";
import { getCurrentUser } from "@/lib/auth/session";

export default async function LoginPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#f5fbfa] text-primary">
      <div aria-hidden="true" className="absolute -left-28 -top-28 size-96 rounded-full bg-teal-100/60 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-40 right-0 size-[30rem] rounded-full bg-sky-100/60 blur-3xl" />

      <div className="relative mx-auto grid min-h-dvh max-w-7xl lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:p-5">
        <section className="relative hidden overflow-hidden rounded-[2rem] bg-[#123f69] p-10 text-white lg:flex lg:flex-col xl:p-14">
          <div aria-hidden="true" className="absolute -right-32 -top-24 size-96 rounded-full border-[70px] border-white/5" />
          <div aria-hidden="true" className="absolute -bottom-28 -left-28 size-80 rounded-full bg-teal-400/10" />
          <div className="relative flex items-center justify-between gap-4">
            <MarketingBrand inverted />
            <Link className="inline-flex w-fit items-center gap-2 text-sm font-bold text-white/75 transition hover:text-white" href="/">
              <ArrowLeft aria-hidden="true" size={17} /> Back home
            </Link>
          </div>

          <div className="relative my-auto max-w-xl py-16">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-teal-100">
              <ChefHat aria-hidden="true" size={16} /> Your kitchen command centre
            </span>
            <h1 className="mt-7 text-4xl font-black leading-[1.08] tracking-[-0.045em] xl:text-[3.35rem]">
              Pick up exactly where your kitchen left off.
            </h1>
            <p className="mt-5 max-w-lg text-base font-medium leading-7 text-blue-100/80 xl:text-lg">
              Orders, prep, customers, and payments are ready when you are—without digging through chats or notebooks.
            </p>

            <div className="mt-10 rounded-2xl border border-white/12 bg-white/8 p-5 backdrop-blur">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs font-bold text-blue-100/65">TODAY&apos;S KITCHEN</p>
                  <p className="mt-1 font-extrabold">Monday prep at a glance</p>
                </div>
                <span className="rounded-full bg-teal-300/15 px-3 py-1.5 text-xs font-bold text-teal-100">On track</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[["12", "To prepare"], ["5", "In progress"], ["8", "Ready"]].map(([value, label]) => (
                  <div className="rounded-xl bg-white/8 p-3" key={label}>
                    <p className="text-2xl font-black">{value}</p>
                    <p className="mt-1 text-[11px] font-semibold text-blue-100/65">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-blue-100/70">
            <span className="flex items-center gap-2"><ShieldCheck size={16} /> Secure workspace</span>
            <span className="flex items-center gap-2"><MessageCircle size={16} /> WhatsApp-ready</span>
            <span className="flex items-center gap-2"><Clock3 size={16} /> Built for busy days</span>
          </div>
        </section>

        <section className="flex min-h-dvh items-center px-4 py-8 sm:px-8 lg:min-h-0 lg:px-10 xl:px-16">
          <div className="mx-auto w-full max-w-[450px]">
            <div className="flex items-center justify-between lg:hidden">
              <MarketingBrand />
              <Link aria-label="Back to home" className="grid size-11 place-items-center rounded-xl border border-border bg-white text-primary" href="/">
                <ArrowLeft aria-hidden="true" size={19} />
              </Link>
            </div>

            <div className="mt-12 lg:mt-0">
              <p className="text-sm font-extrabold uppercase tracking-[0.12em] text-accent">Welcome back</p>
              <h2 className="mt-3 text-3xl font-black tracking-[-0.045em] text-[#0d2854] sm:text-[2.6rem]">Sign in to your desk</h2>
              <p className="mt-3 text-[15px] font-medium leading-6 text-muted-foreground">
                Enter your details to open today&apos;s kitchen workspace.
              </p>
            </div>

            <LoginForm />

            <div className="mt-7 flex items-start gap-3 rounded-xl border border-[#dcebed] bg-white/70 p-4 text-sm text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={18} />
              <p className="font-medium leading-5">Your workspace and customer data stay private to your business.</p>
            </div>

            <p className="mt-8 text-center text-sm font-medium text-muted-foreground">
              New to WhiskDesk?{" "}
              <Link className="font-extrabold text-accent transition hover:text-teal-700 hover:underline" href="/signup">
                Create your free account
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
