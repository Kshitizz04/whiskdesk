import { Sidebar } from "@/components/desktop/Sidebar";
import { BottomNav } from "@/components/mobile/BottomNav";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-background md:flex">
      <Sidebar />
      <main className="w-full pb-20 md:pb-0">{children}</main>
      <BottomNav />
    </div>
  );
}
