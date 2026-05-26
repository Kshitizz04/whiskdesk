import Link from "next/link";

const navItems = [
  { href: "/today", label: "Today" },
  { href: "/orders", label: "Orders" },
  { href: "/customers", label: "Customers" },
  { href: "/products", label: "Products" },
  { href: "/settings", label: "Settings" },
];

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-white md:hidden">
      <div className="grid grid-cols-5">
        {navItems.map((item) => (
          <Link
            className="flex min-h-16 items-center justify-center px-2 text-center text-sm font-semibold text-muted-foreground"
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
