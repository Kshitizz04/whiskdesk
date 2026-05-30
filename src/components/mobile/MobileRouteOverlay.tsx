"use client";

import { useRouter } from "next/navigation";

import { MobileOverlayHeader } from "@/components/mobile/MobileOverlayHeader";
import { cn } from "@/lib/utils";

type MobileRouteOverlayProps = {
  backHref?: string;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  title: string;
};

export function MobileRouteOverlay({
  backHref = "/organisation",
  children,
  className,
  contentClassName,
  title,
}: MobileRouteOverlayProps) {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) {
      router.back();
      return;
    }

    router.push(backHref);
  }

  return (
    <section
      className={cn(
        "fixed inset-0 z-50 flex min-h-dvh flex-col bg-background md:static md:z-auto md:block md:min-h-0 md:bg-transparent",
        className,
      )}
    >
      <MobileOverlayHeader className="md:hidden" onBack={goBack} title={title} />
      <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 py-5 md:overflow-visible md:p-0", contentClassName)}>
        {children}
      </div>
    </section>
  );
}
