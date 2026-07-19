import { OrganisationSidebar } from "@/components/organisation/navigation/OrganisationSidebar";

export default function OrganisationLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex w-full flex-col gap-5 px-4 py-5 md:px-8 md:py-8">
      <div className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)]">
        <OrganisationSidebar />
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
