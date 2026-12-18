import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/auth/routes";

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Image
        src="/brand/sliceprofit-logo.jpeg"
        alt="SliceProfit — calculadora de custo e preço para impressão 3D"
        width={360}
        height={360}
        priority
      />
      <p className="max-w-md text-sm text-balance text-muted-foreground">
        Plataforma de precificação para impressão 3D. Fundação técnica do projeto concluída; as
        funcionalidades chegam nas próximas fases.
      </p>
      <div className="flex gap-3">
        <Link href={ROUTES.login} className={buttonVariants()}>
          Entrar
        </Link>
        <Link href={ROUTES.signUp} className={buttonVariants({ variant: "outline" })}>
          Criar conta
        </Link>
      </div>
    </main>
  );
}
