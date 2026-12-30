import "server-only";
import { z } from "zod";
import type { OrganizationRole, RecordStatus } from "@/generated/prisma/client";
import { recordStatusSchema } from "@/lib/validation/names";
import { withTenant, type TenantTransaction } from "@/server/db/tenant";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import {
  createRecord,
  findRecord,
  listRecords,
  updateRecord,
  type CatalogDelegate,
  type StatusFilter,
} from "@/server/repositories/catalog";
import type { AccountContext } from "@/server/repositories/account";

const WRITER_ROLES: readonly OrganizationRole[] = ["OWNER", "ADMIN"];
const idSchema = z.uuid();

export function canWrite(role: OrganizationRole): boolean {
  return WRITER_ROLES.includes(role);
}

function assertCanWrite(
  account: AccountContext,
  roles: readonly OrganizationRole[] = WRITER_ROLES,
) {
  if (!roles.includes(account.role)) throw new ForbiddenError();
}

function parseId(id: string): string {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) throw new NotFoundError();
  return parsed.data;
}

type FactoryConfig<Data extends object, Row, Dto> = {
  /** Quem pode criar/editar; padrão OWNER e ADMIN. O RLS do banco precisa conceder o mesmo. */
  writerRoles?: readonly OrganizationRole[];
  schema: z.ZodType<Data>;
  delegate: (tx: TenantTransaction) => CatalogDelegate<Row, Data>;
  toDto: (row: Row) => Dto;
};

/**
 * CRUD padrão dos cadastros, idêntico para todos:
 *  - a organização vem da sessão (`account`), nunca da entrada;
 *  - leitura para qualquer membro; escrita só OWNER/ADMIN (o RLS do banco também exige);
 *  - a entrada é validada de novo aqui (`unknown`), mesmo que a interface já tenha validado;
 *  - não existe exclusão: registros são desativados (status INACTIVE).
 */
export function createCatalogService<Data extends object, Row, Dto>(
  config: FactoryConfig<Data, Row, Dto>,
) {
  const { schema, delegate, toDto, writerRoles } = config;

  function parseInput(input: unknown): Data {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw new ValidationError(z.flattenError(parsed.error).fieldErrors);
    return parsed.data;
  }

  return {
    async list(account: AccountContext, status: StatusFilter = "ACTIVE"): Promise<Dto[]> {
      return withTenant(account.user.id, async (tx) => {
        const rows = await listRecords(delegate(tx), account.organization.id, status);
        return rows.map(toDto);
      });
    },

    async get(account: AccountContext, id: string): Promise<Dto> {
      const recordId = parseId(id);
      return withTenant(account.user.id, async (tx) => {
        const row = await findRecord(delegate(tx), account.organization.id, recordId);
        if (!row) throw new NotFoundError();
        return toDto(row);
      });
    },

    async create(account: AccountContext, input: unknown): Promise<Dto> {
      assertCanWrite(account, writerRoles);
      const data = parseInput(input);
      return withTenant(account.user.id, async (tx) =>
        toDto(await createRecord(delegate(tx), account.organization.id, data)),
      );
    },

    async update(account: AccountContext, id: string, input: unknown): Promise<Dto> {
      assertCanWrite(account, writerRoles);
      const recordId = parseId(id);
      const data = parseInput(input);
      return withTenant(account.user.id, async (tx) => {
        const target = delegate(tx);
        const count = await updateRecord(target, account.organization.id, recordId, data);
        if (count === 0) throw new NotFoundError();
        const row = await findRecord(target, account.organization.id, recordId);
        if (!row) throw new NotFoundError();
        return toDto(row);
      });
    },

    async setStatus(account: AccountContext, id: string, status: RecordStatus): Promise<Dto> {
      assertCanWrite(account, writerRoles);
      const recordId = parseId(id);
      const nextStatus = recordStatusSchema.parse(status);
      return withTenant(account.user.id, async (tx) => {
        const target = delegate(tx);
        const count = await updateRecord(target, account.organization.id, recordId, {
          status: nextStatus,
        });
        if (count === 0) throw new NotFoundError();
        const row = await findRecord(target, account.organization.id, recordId);
        if (!row) throw new NotFoundError();
        return toDto(row);
      });
    },
  };
}
