import "server-only";
import type { RecordStatus } from "@/generated/prisma/client";

export type StatusFilter = RecordStatus | "ALL";

/**
 * Subconjunto do delegate do Prisma usado por todos os cadastros. Toda operação recebe
 * `organizationId` explicitamente (além do RLS do banco): defesa em profundidade.
 */
export interface CatalogDelegate<Row, Data> {
  findMany(args: {
    where: { organizationId: string; status?: RecordStatus };
    orderBy: { name: "asc" };
  }): Promise<Row[]>;
  findFirst(args: { where: { id: string; organizationId: string } }): Promise<Row | null>;
  create(args: { data: Data & { organizationId: string } }): Promise<Row>;
  updateMany(args: {
    where: { id: string; organizationId: string };
    data: Data | { status: RecordStatus };
  }): Promise<{ count: number }>;
}

export function listRecords<Row, Data>(
  delegate: CatalogDelegate<Row, Data>,
  organizationId: string,
  status: StatusFilter,
) {
  return delegate.findMany({
    where: status === "ALL" ? { organizationId } : { organizationId, status },
    orderBy: { name: "asc" },
  });
}

export function findRecord<Row, Data>(
  delegate: CatalogDelegate<Row, Data>,
  organizationId: string,
  id: string,
) {
  return delegate.findFirst({ where: { id, organizationId } });
}

export function createRecord<Row, Data>(
  delegate: CatalogDelegate<Row, Data>,
  organizationId: string,
  data: Data,
) {
  return delegate.create({ data: { ...data, organizationId } });
}

/** Devolve quantas linhas foram alteradas (0 = não existe nesta organização ou sem permissão). */
export async function updateRecord<Row, Data>(
  delegate: CatalogDelegate<Row, Data>,
  organizationId: string,
  id: string,
  data: Data | { status: RecordStatus },
) {
  const { count } = await delegate.updateMany({ where: { id, organizationId }, data });
  return count;
}
