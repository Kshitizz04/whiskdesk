import { OrganisationSectionNav } from "@/components/organisation/OrganisationSectionNav";

export default function OrganisationLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-normal text-foreground">Organisation</h1>
      </header>

      <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="md:sticky md:top-32 md:self-start">
          <OrganisationSectionNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
