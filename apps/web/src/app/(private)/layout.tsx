import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/server/actions/auth";
import { requireAccount } from "@/server/auth/session";

export const metadata: Metadata = { robots: { index: false } };

export default async function PrivateLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const account = await requireAccount();

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <span className="text-sm font-medium">{account.organization.name}</span>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" size="sm">
            Sair
          </Button>
        </form>
      </header>
      {children}
    </div>
  );
}
