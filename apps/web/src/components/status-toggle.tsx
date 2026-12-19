"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";

type StatusToggleProps = {
  id: string;
  status: "ACTIVE" | "INACTIVE";
  /** Nome do registro, usado no rótulo acessível do botão. */
  label: string;
  action: (id: string, status: "ACTIVE" | "INACTIVE") => Promise<ActionResult>;
};

/** Desativa/reativa um cadastro (nada é excluído). */
export function StatusToggle({ id, status, label, action }: StatusToggleProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const next = status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  const verb = status === "ACTIVE" ? "Desativar" : "Reativar";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        aria-label={`${verb} ${label}`}
        onClick={() => {
          setError(undefined);
          startTransition(async () => {
            const result = await action(id, next);
            if (result.ok) router.refresh();
            else setError(result.error ?? "Não foi possível alterar o status.");
          });
        }}
      >
        {verb}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </>
  );
}
