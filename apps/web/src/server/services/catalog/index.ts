import "server-only";
import { customerSchema } from "@/features/customers/schemas";
import { extraItemSchema, laborOperationSchema } from "@/features/extras/schemas";
import { materialSchema } from "@/features/materials/schemas";
import { pricingProfileSchema } from "@/features/pricing/schemas";
import { printerSchema } from "@/features/printers/schemas";
import { overheadExpenseSchema } from "@/features/settings/schemas";
import {
  toCustomerDto,
  toExtraItemDto,
  toLaborOperationDto,
  toMaterialDto,
  toOverheadExpenseDto,
  toPricingProfileDto,
  toPrinterDto,
} from "./dto";
import { createCatalogService } from "./factory";

export { canWrite } from "./factory";
export type * from "./dto";

export const printerService = createCatalogService({
  schema: printerSchema,
  delegate: (tx) => tx.printer,
  toDto: toPrinterDto,
});

export const materialService = createCatalogService({
  schema: materialSchema,
  delegate: (tx) => tx.material,
  toDto: toMaterialDto,
});

export const extraItemService = createCatalogService({
  schema: extraItemSchema,
  delegate: (tx) => tx.extraItem,
  toDto: toExtraItemDto,
});

export const laborOperationService = createCatalogService({
  schema: laborOperationSchema,
  delegate: (tx) => tx.laborOperation,
  toDto: toLaborOperationDto,
});

export const pricingProfileService = createCatalogService({
  schema: pricingProfileSchema,
  delegate: (tx) => tx.pricingProfile,
  toDto: toPricingProfileDto,
});

export const overheadExpenseService = createCatalogService({
  schema: overheadExpenseSchema,
  delegate: (tx) => tx.overheadExpense,
  toDto: toOverheadExpenseDto,
});

export { getMonthlyOverheadTotal } from "./overhead-total";

/** Clientes: qualquer membro da organização cria e edita (o RLS concede o mesmo). */
export const customerService = createCatalogService({
  schema: customerSchema,
  writerRoles: ["OWNER", "ADMIN", "MEMBER"],
  delegate: (tx) => tx.customer,
  toDto: toCustomerDto,
});
