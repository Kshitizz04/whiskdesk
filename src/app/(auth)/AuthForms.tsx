"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Loader2, Lock, Mail, Phone, Store, User } from "lucide-react";
import type { AuthFormState } from "./actions";
import { login, signup } from "./actions";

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
    <label className="grid gap-2 text-sm font-semibold">
      {label}
      <span className="flex min-h-12 items-center gap-3 rounded-md border border-border bg-white px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
        <Icon aria-hidden="true" className="shrink-0 text-muted-foreground" size={19} />
        <input
          autoComplete={autoComplete}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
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
    <form action={formAction} className="mt-6 grid gap-4">
      <Field
        autoComplete="email"
        icon={Mail}
        label="Email"
        name="email"
        placeholder="you@example.com"
        type="email"
        value={state.fields?.email}
      />
      <Field
        autoComplete="current-password"
        icon={Lock}
        label="Password"
        name="password"
        placeholder="Your password"
        type="password"
      />
      <FormMessage state={state} />
      <button
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 text-base font-bold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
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
    <form action={formAction} className="mt-6 grid gap-4">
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
      <Field
        autoComplete="new-password"
        icon={Lock}
        label="Password"
        name="password"
        placeholder="At least 8 characters"
        type="password"
      />
      <FormMessage state={state} />
      <button
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 text-base font-bold text-primary-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-70"
        disabled={pending || state.success}
        type="submit"
      >
        {pending ? <Loader2 aria-hidden="true" className="animate-spin" size={19} /> : null}
        <span>{pending ? "Creating account..." : "Create account"}</span>
      </button>
      {state.success ? (
        <Link className="text-sm font-bold text-primary" href="/login">
          Go to sign in
        </Link>
      ) : null}
    </form>
  );
}
