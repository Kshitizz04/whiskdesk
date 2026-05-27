import { Card, CardContent } from "@/components/ui/card";

export default function OrganisationPage() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-3xl font-bold tracking-normal">Organisation</h1>
      <Card className="mt-5">
        <CardContent className="p-5">
          <p className="text-muted-foreground">Tenant profile and organisation details will connect here.</p>
        </CardContent>
      </Card>
    </section>
  );
}
