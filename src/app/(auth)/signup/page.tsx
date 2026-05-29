import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";

import logoMark from "@/assets/logo-art-zoomed.png";
import { SignupForm } from "@/components/auth/AuthForms";
import { getCurrentUser } from "@/lib/auth/session";

export default async function SignupPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted px-4 py-10">
      <section className="w-full max-w-sm rounded-lg border border-border bg-white p-6 shadow-sm">
        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-border">
          <Image alt="" aria-hidden="true" className="size-12 object-contain" priority src={logoMark} />
        </div>
        <h1 className="mt-5 text-2xl font-bold">Create account</h1>
        <p className="mt-2 text-sm font-medium text-muted-foreground">
          Set up your business workspace and start managing daily orders.
        </p>
        <SignupForm />
        <Link className="mt-5 block text-sm font-semibold text-primary" href="/login">
          Sign in instead
        </Link>
      </section>
    </main>
  );
}
