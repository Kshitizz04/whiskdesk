import Link from "next/link";

import { cn } from "@/lib/utils";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type MobileDirectoryItem = {
  href: string;
  label: string;
  description?: string;
  Icon?: LucideIcon;
};

export type MobileDirectoryGroup = {
  label: string;
  description?: string;
  Icon?: LucideIcon;
  items: MobileDirectoryItem[];
};

type MobileDirectoryListProps = {
  className?: string;
  groups?: MobileDirectoryGroup[];
  items?: MobileDirectoryItem[];
};

function DirectoryIcon({ Icon }: { Icon?: LucideIcon }) {
  return Icon ? (
    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-primary">
      <Icon aria-hidden="true" className="size-5" />
    </span>
  ) : null;
}

function DirectoryText({ description, label }: { description?: string; label: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-base font-bold text-foreground">{label}</span>
      {description ? <span className="mt-0.5 block text-sm font-medium text-muted-foreground">{description}</span> : null}
    </span>
  );
}

function DirectoryLink({ item, nested = false }: { item: MobileDirectoryItem; nested?: boolean }) {
  return (
    <Link
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-lg border border-border bg-card px-4 text-left shadow-sm transition-colors hover:bg-muted",
        nested && "min-h-14 border-0 bg-background shadow-none",
      )}
      href={item.href}
    >
      <DirectoryIcon Icon={item.Icon} />
      <DirectoryText description={item.description} label={item.label} />
    </Link>
  );
}

export function MobileDirectoryList({ className, groups = [], items = [] }: MobileDirectoryListProps) {
  return (
    <nav aria-label="Directory" className={cn("grid gap-3", className)}>
      {items.map((item) => (
        <DirectoryLink item={item} key={item.href} />
      ))}

      {groups.map((group) => (
        <details className="group rounded-lg border border-border bg-card shadow-sm" key={group.label}>
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 marker:content-none">
            <DirectoryIcon Icon={group.Icon} />
            <DirectoryText description={group.description} label={group.label} />
            <span className="ml-auto text-sm font-bold text-muted-foreground transition-transform group-open:rotate-90">
              <ChevronRight/>
            </span>
          </summary>
          <div className="grid gap-1 border-t border-border p-2">
            {group.items.map((item) => (
              <DirectoryLink item={item} key={item.href} nested />
            ))}
          </div>
        </details>
      ))}
    </nav>
  );
}
