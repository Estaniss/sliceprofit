import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusToggle } from "@/components/status-toggle";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { MATERIAL_TYPE_LABELS, WEIGHT_UNIT_LABELS } from "@/features/materials/labels";
import { ROUTES } from "@/lib/auth/routes";
import { formatBRL, formatDecimalPtBR } from "@/lib/format/number";
import { setMaterialStatusAction } from "@/server/actions/materials";
import { requireAccount } from "@/server/auth/session";
import { canWrite, materialService } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Materiais" };

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<{ inativos?: string }>;
}) {
  const account = await requireAccount();
  const showInactive = (await searchParams).inativos === "1";
  const materials = await materialService.list(account, showInactive ? "ALL" : "ACTIVE");
  const writable = canWrite(account.role);

  return (
    <main>
      <PageHeader
        title="Materiais"
        description="Filamentos e demais materiais. O custo por grama é calculado automaticamente."
        actions={
          writable ? (
            <Link href={`${ROUTES.materials}/nova`} className={buttonVariants()}>
              <Plus className="size-4" aria-hidden="true" />
              Novo material
            </Link>
          ) : null
        }
      />

      <div className="mb-3 flex justify-end">
        <Link
          href={showInactive ? ROUTES.materials : `${ROUTES.materials}?inativos=1`}
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {showInactive ? "Ocultar inativos" : "Mostrar inativos"}
        </Link>
      </div>

      {materials.length === 0 ? (
        <EmptyState
          title={showInactive ? "Nenhum material cadastrado" : "Nenhum material ativo"}
          description={
            writable
              ? "Cadastre seus filamentos para calcular o custo de material de cada peça."
              : "Peça a um administrador da organização para cadastrar os materiais."
          }
          action={
            writable ? (
              <Link href={`${ROUTES.materials}/nova`} className={buttonVariants()}>
                Cadastrar material
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Nome
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Tipo
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Preço
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Peso
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Custo por grama
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Desperdício
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                {writable ? (
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    Ações
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y">
              {materials.map((material) => (
                <tr key={material.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium">{material.name}</div>
                    {material.color || material.manufacturer ? (
                      <div className="text-xs text-muted-foreground">
                        {[material.color, material.manufacturer].filter(Boolean).join(" · ")}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <Badge>{MATERIAL_TYPE_LABELS[material.type]}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBRL(material.purchasePrice)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatDecimalPtBR(material.netWeight, 0)}{" "}
                    {WEIGHT_UNIT_LABELS[material.weightUnit]}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBRL(material.costPerGram)}/g
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatDecimalPtBR(material.wasteRatePct, 0)}%
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={material.status === "ACTIVE" ? "success" : "muted"}>
                      {material.status === "ACTIVE" ? "Ativo" : "Inativo"}
                    </Badge>
                  </td>
                  {writable ? (
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`${ROUTES.materials}/${material.id}`}
                          aria-label={`Editar ${material.name}`}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          Editar
                        </Link>
                        <StatusToggle
                          id={material.id}
                          status={material.status}
                          label={material.name}
                          action={setMaterialStatusAction}
                        />
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
