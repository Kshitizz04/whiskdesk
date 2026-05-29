import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function OrganisationMenuPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Menu</CardTitle>
        <CardDescription>Menu management will be added here.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="min-h-48 rounded-lg border border-dashed border-border bg-background" />
      </CardContent>
    </Card>
  );
}
