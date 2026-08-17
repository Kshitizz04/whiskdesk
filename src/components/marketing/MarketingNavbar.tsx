import Image from "next/image";
import Link from "next/link";

import logoMark from "@/assets/logo-art-zoomed.png";

export function MarketingBrand({ inverted = false }: { inverted?: boolean }) {
  return (
    <Link className="group flex items-center gap-2.5" href="/" aria-label="WhiskDesk home">
      <span className="flex size-10 items-center justify-center overflow-hidden rounded-lg border border-[#d5e9e9] bg-white shadow-sm">
        <Image
          alt=""
          aria-hidden="true"
          className="size-12 max-w-none object-cover transition group-hover:scale-105"
          height={48}
          src={logoMark}
          width={48}
        />
      </span>
      <span className={`text-xl font-black tracking-[-0.065em] ${inverted ? "text-white" : "text-[#123257]"}`}>
        Whisk<span className={inverted ? "text-teal-300" : "text-teal-600"}>Desk</span>
      </span>
    </Link>
  );
}

export function MarketingNavbar() {
  return (
    <header className="fixed left-1/2 top-3 z-50 flex min-h-15 w-[calc(100%-2rem)] max-w-7xl -translate-x-1/2 items-center justify-between gap-4 rounded-2xl border border-[#dcebed] bg-white/92 px-3 py-2 shadow-[0_10px_30px_rgba(16,38,58,0.09)] backdrop-blur-md sm:px-4 md:top-4">
      <MarketingBrand />
      <nav className="hidden items-center gap-9 text-sm font-semibold text-slate-700 md:flex" aria-label="Landing navigation">
        <Link className="transition hover:text-teal-700" href="/#how-it-works">How it works</Link>
        <Link className="transition hover:text-teal-700" href="/#proof">Features</Link>
        <Link className="transition hover:text-teal-700" href="/#customers">Customers</Link>
      </nav>
      <Link className="inline-flex min-h-10 items-center rounded-lg border border-[#bdd4dd] bg-white px-4 text-sm font-bold text-[#123257] shadow-sm transition hover:border-teal-600 hover:text-teal-700" href="/login">
        Sign in
      </Link>
    </header>
  );
}
