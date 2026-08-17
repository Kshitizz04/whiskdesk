"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Eye, EyeOff, Loader2, Lock, Mail, Phone, Store, User } from "lucide-react";
import { AuthFormState, login, signup } from "@/actions/auth.actions";

const initialState: AuthFormState = { message: "" };

function Field({
  autoComplete,
  icon: Icon,
  label,
  name,
  placeholder,
  type = "text",
  value,
}: {
  autoComplete: string;
  icon: LucideIcon;
  label: string;
  name: string;
  placeholder: string;
  type?: string;
  value?: string;
}) {
  return (
    <label className="grid gap-2 text-sm font-bold text-[#17354f]">
      {label}
      <span className="flex min-h-12 items-center gap-3 rounded-xl border border-[#d7e5e7] bg-white px-3.5 shadow-[0_1px_2px_rgba(16,38,58,0.03)] transition focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/10">
        <Icon aria-hidden="true" className="shrink-0 text-muted-foreground" size={19} />
        <input
          autoComplete={autoComplete}
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium text-primary outline-none placeholder:font-normal placeholder:text-slate-400"
          defaultValue={value}
          name={name}
          placeholder={placeholder}
          required
          type={type}
        />
      </span>
    </label>
  );
}

function PasswordField({ autoComplete = "new-password" }: { autoComplete?: "current-password" | "new-password" }) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="grid gap-2 text-sm font-bold text-[#17354f]">
      Password
      <span className="flex min-h-12 items-center gap-3 rounded-xl border border-[#d7e5e7] bg-white px-3.5 shadow-[0_1px_2px_rgba(16,38,58,0.03)] transition focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/10">
        <Lock aria-hidden="true" className="shrink-0 text-muted-foreground" size={19} />
        <input
          autoComplete={autoComplete}
          className="h-11 min-w-0 flex-1 bg-transparent text-[15px] font-medium text-primary outline-none placeholder:font-normal placeholder:text-slate-400"
          name="password"
          placeholder="At least 8 characters"
          required
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={visible ? "Hide password" : "Show password"}
          className="-mr-1 grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          {visible ? <EyeOff aria-hidden="true" size={19} /> : <Eye aria-hidden="true" size={19} />}
        </button>
      </span>
    </label>
  );
}

function FormMessage({ state }: { state: AuthFormState }) {
  if (!state.message) {
    return null;
  }

  return (
    <p
      className={`rounded-md border px-3 py-2 text-sm font-semibold ${
        state.success
          ? "border-green-200 bg-green-50 text-green-800"
          : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {state.message}
    </p>
  );
}

export function LoginForm() {
  const [state, formAction, pending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="mt-8 grid gap-5">
      <Field
        autoComplete="email"
        icon={Mail}
        label="Email"
        name="email"
        placeholder="you@example.com"
        type="email"
        value={state.fields?.email}
      />
      <PasswordField autoComplete="current-password" />
      <FormMessage state={state} />
      <button
        className="mt-1 inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-[#123f69] px-4 text-[15px] font-extrabold text-white shadow-[0_10px_24px_rgba(18,63,105,0.2)] transition hover:-translate-y-0.5 hover:bg-[#0d3152] disabled:cursor-not-allowed disabled:opacity-70"
        disabled={pending}
        type="submit"
      >
        {pending ? <Loader2 aria-hidden="true" className="animate-spin" size={19} /> : null}
        <span>{pending ? "Signing in..." : "Sign in"}</span>
      </button>
    </form>
  );
}

export function SignupForm() {
  const [state, formAction, pending] = useActionState(signup, initialState);

  return (
    <form action={formAction} className="mt-7 grid gap-4">
      <Field
        autoComplete="organization"
        icon={Store}
        label="Business name"
        name="businessName"
        placeholder="Asha's Kitchen"
        value={state.fields?.businessName}
      />
      <Field
        autoComplete="name"
        icon={User}
        label="Your name"
        name="ownerName"
        placeholder="Asha Rao"
        value={state.fields?.ownerName}
      />
      <Field
        autoComplete="tel"
        icon={Phone}
        label="Phone"
        name="phone"
        placeholder="+91 98765 43210"
        type="tel"
        value={state.fields?.phone}
      />
      <Field
        autoComplete="email"
        icon={Mail}
        label="Email"
        name="email"
        placeholder="you@example.com"
        type="email"
        value={state.fields?.email}
      />
      <PasswordField autoComplete="new-password" />
      <FormMessage state={state} />
      <button
        className="mt-1 inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-extrabold text-accent-foreground shadow-[0_10px_24px_rgba(5,146,142,0.18)] transition hover:-translate-y-0.5 hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
        disabled={pending || state.success}
        type="submit"
      >
        {pending ? <Loader2 aria-hidden="true" className="animate-spin" size={19} /> : null}
        <span>{pending ? "Creating account..." : "Start free"}</span>
      </button>
      {state.success ? (
        <Link className="text-sm font-bold text-primary" href="/login">
          Go to sign in
        </Link>
      ) : null}
    </form>
  );
}
