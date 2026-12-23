import type { Metadata } from "next";
import { AppNav, type NavItem } from "@/components/app-nav";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/lib/auth/routes";
import { signOutAction } from "@/server/actions/auth";
import { requireAccount } from "@/server/auth/session";

export const metadata: Metadata = { robots: { index: false } };

const NAV_ITEMS: NavItem[] = [
  { href: ROUTES.app, label: "Início", icon: "home" },
  { href: ROUTES.calculator, label: "Precificar", icon: "calculator" },
  { href: ROUTES.printers, label: "Impressoras", icon: "printers" },
  { href: ROUTES.materials, label: "Materiais", icon: "materials" },
  { href: ROUTES.extras, label: "Extras", icon: "extras" },
  { href: ROUTES.operations, label: "Operações", icon: "operations" },
  { href: ROUTES.profiles, label: "Perfis", icon: "profiles" },
  { href: ROUTES.overhead, label: "Despesas", icon: "overhead" },
];

export default async function PrivateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const account = await requireAccount();

  const signOut = (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="sm">
        Sair
      </Button>
    </form>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="hidden flex-col justify-between border-r bg-card p-4 md:flex">
        <div className="grid gap-6">
          <div className="px-3">
            <p className="text-sm font-semibold">SliceProfit</p>
            <p className="truncate text-xs text-muted-foreground">{account.organization.name}</p>
          </div>
          <AppNav items={NAV_ITEMS} orientation="vertical" />
        </div>
        <div className="flex items-center justify-between gap-2 px-3">
          <span className="truncate text-xs text-muted-foreground">{account.user.name}</span>
          {signOut}
        </div>
      </aside>

      <div className="min-w-0">
        <header className="border-b bg-card md:hidden">
          <div className="flex items-center justify-between px-4 py-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">SliceProfit</p>
              <p className="truncate text-xs text-muted-foreground">{account.organization.name}</p>
            </div>
            {signOut}
          </div>
          <AppNav items={NAV_ITEMS} orientation="horizontal" />
        </header>
        <div className="px-4 py-6 md:px-8 md:py-8">{children}</div>
      </div>
    </div>
  );
}
