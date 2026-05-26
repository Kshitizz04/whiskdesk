import Link from "next/link";

const navItems = [
  { href: "/today", label: "Today" },
  { href: "/orders", label: "Orders" },
  { href: "/customers", label: "Customers" },
  { href: "/products", label: "Products" },
  { href: "/automations", label: "Automations" },
  { href: "/settings", label: "Settings" },
];

export function Sidebar() {
  return (
    <aside className="hidden min-h-dvh w-64 border-r border-border bg-muted px-5 py-6 md:block">
      <Link className="block text-xl font-bold text-foreground" href="/today">
        WhiskDesk
      </Link>
      <nav className="mt-8 flex flex-col gap-2">
        {navItems.map((item) => (
          <Link
            className="rounded-md px-4 py-3 text-base font-semibold text-muted-foreground hover:bg-white hover:text-foreground"
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
