import Link from "next/link";

export default function SignupPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted px-4 py-10">
      <section className="w-full max-w-sm rounded-lg border border-border bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold">Create account</h1>
        <form className="mt-6 grid gap-4">
          <label className="grid gap-2 text-sm font-semibold">
            Business name
            <input className="min-h-12 rounded-md border border-border px-3 text-base" name="businessName" />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Email
            <input
              className="min-h-12 rounded-md border border-border px-3 text-base"
              name="email"
              type="email"
            />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Password
            <input
              className="min-h-12 rounded-md border border-border px-3 text-base"
              name="password"
              type="password"
            />
          </label>
          <button
            className="min-h-12 rounded-md bg-primary px-4 text-base font-bold text-primary-foreground"
            type="button"
          >
            Create account
          </button>
        </form>
        <Link className="mt-5 block text-sm font-semibold text-primary" href="/login">
          Sign in instead
        </Link>
      </section>
    </main>
  );
}
