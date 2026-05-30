import { MobileRouteOverlay } from "@/components/mobile/MobileRouteOverlay";

type OrganisationRouteShellProps = {
  children: React.ReactNode;
  title: string;
};

export function OrganisationRouteShell({ children, title }: OrganisationRouteShellProps) {
  return (
    <MobileRouteOverlay backHref="/organisation" title={title}>
      {children}
    </MobileRouteOverlay>
  );
}
