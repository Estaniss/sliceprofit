import type { ReactNode } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { StatusToggle } from "@/components/status-toggle";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

export type CatalogColumn<T> = {
  header: string;
  align?: "right";
  cell: (row: T) => ReactNode;
};

type Row = { id: string; name: string; status: "ACTIVE" | "INACTIVE" };

type CatalogListProps<T extends Row> = {
  title: string;
  description: string;
  /** Caminho da lista (ex.: /app/impressoras); criar e editar ficam em /nova e /[id]. */
  basePath: string;
  newLabel: string;
  rows: T[];
  showInactive: boolean;
  writable: boolean;
  columns: CatalogColumn<T>[];
  statusLabels: { active: string; inactive: string };
  toggleLabels: { show: string; hide: string };
  empty: {
    titleActive: string;
    titleAll: string;
    ownerHint: string;
    memberHint: string;
    cta: string;
  };
  statusAction: (id: string, status: "ACTIVE" | "INACTIVE") => Promise<ActionResult>;
  /** Conteúdo opcional acima da tabela (avisos, totais). */
  intro?: ReactNode;
};

/** Primeira coluna padrão: nome em destaque e, opcionalmente, uma linha secundária. */
export function nameCell(name: string, secondary?: string | null): ReactNode {
  return (
    <>
      <div className="font-medium">{name}</div>
      {secondary ? <div className="text-xs text-muted-foreground">{secondary}</div> : null}
    </>
  );
}

/** Lista padrão dos cadastros: cabeçalho, filtro de inativos, estado vazio, tabela e ações. */
export function CatalogList<T extends Row>(props: CatalogListProps<T>) {
  const { basePath, rows, showInactive, writable, columns, statusLabels, empty } = props;
  const newHref = `${basePath}/nova`;

  return (
    <main>
      <PageHeader
        title={props.title}
        description={props.description}
        actions={
          writable ? (
            <Link href={newHref} className={buttonVariants()}>
              <Plus className="size-4" aria-hidden="true" />
              {props.newLabel}
            </Link>
          ) : null
        }
      />

      {props.intro}

      <div className="mb-3 flex justify-end">
        <Link
          href={showInactive ? basePath : `${basePath}?inativos=1`}
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {showInactive ? props.toggleLabels.hide : props.toggleLabels.show}
        </Link>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={showInactive ? empty.titleAll : empty.titleActive}
          description={writable ? empty.ownerHint : empty.memberHint}
          action={
            writable ? (
              <Link href={newHref} className={buttonVariants()}>
                {empty.cta}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.header}
                    scope="col"
                    className={cn(
                      "px-4 py-3 font-medium",
                      column.align === "right" && "text-right",
                    )}
                  >
                    {column.header}
                  </th>
                ))}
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
              {rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((column) => (
                    <td
                      key={column.header}
                      className={cn(
                        "px-4 py-3",
                        column.align === "right" && "text-right tabular-nums",
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                  <td className="px-4 py-3">
                    <Badge variant={row.status === "ACTIVE" ? "success" : "muted"}>
                      {row.status === "ACTIVE" ? statusLabels.active : statusLabels.inactive}
                    </Badge>
                  </td>
                  {writable ? (
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`${basePath}/${row.id}`}
                          aria-label={`Editar ${row.name}`}
                          className={buttonVariants({ variant: "ghost", size: "sm" })}
                        >
                          Editar
                        </Link>
                        <StatusToggle
                          id={row.id}
                          status={row.status}
                          label={row.name}
                          action={props.statusAction}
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
