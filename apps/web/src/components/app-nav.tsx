"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  House,
  Package,
  Printer,
  Puzzle,
  Receipt,
  SlidersHorizontal,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  home: House,
  calculator: Calculator,
  printers: Printer,
  materials: Package,
  extras: Puzzle,
  operations: Wrench,
  profiles: SlidersHorizontal,
  overhead: Receipt,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

/** Links do menu lateral (desktop) ou da barra rolável (mobile), com a página atual destacada. */
export function AppNav({
  items,
  orientation,
}: {
  items: NavItem[];
  orientation: "vertical" | "horizontal";
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className={cn(
        "flex gap-1",
        orientation === "vertical" ? "flex-col" : "overflow-x-auto px-4 pb-2",
      )}
    >
      {items.map(({ href, label, icon }) => {
        const Icon = ICONS[icon] ?? House;
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-accent font-medium text-accent-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
