import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ROUTES } from "@/lib/auth/routes";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <Link href={ROUTES.home} aria-label="SliceProfit — página inicial">
        <Image
          src="/brand/sliceprofit-logo.jpeg"
          alt="SliceProfit"
          width={160}
          height={160}
          priority
        />
      </Link>
      <div className="w-full max-w-sm rounded-lg border bg-card p-6">{children}</div>
    </main>
  );
}
