import Link from "next/link";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SignupForm } from "@/components/auth/AuthForms";

export default async function SignupPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted px-4 py-10">
      <section className="w-full max-w-sm rounded-lg border border-border bg-white p-6 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Store aria-hidden="true" size={24} />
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
