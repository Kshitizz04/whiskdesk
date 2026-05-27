import { BreadcrumbNavigation } from "@/components/desktop/BreadcrumbNavigation";
import { Navbar } from "@/components/desktop/Navbar";
import { BottomNav } from "@/components/mobile/BottomNav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <Navbar />
      <BreadcrumbNavigation />
      <main className="w-full pb-20 md:pb-0">{children}</main>
      <BottomNav />
    </div>
  );
}
