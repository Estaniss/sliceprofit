// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  BILLING_TYPES,
  EXTRA_ITEM_CATEGORIES,
  LABOR_OPERATION_KINDS,
} from "@/features/extras/schemas";
import { MATERIAL_TYPES, WEIGHT_UNITS } from "@/features/materials/schemas";
import { QUOTE_STATUSES } from "@/features/quotes/schemas";
import { PRINTER_TECHNOLOGIES } from "@/features/printers/schemas";
import {
  BillingType,
  ExtraItemCategory,
  LaborOperationKind,
  MaterialType,
  PrinterTechnology,
  QuoteStatus,
  RecordStatus,
  WeightUnit,
} from "@/generated/prisma/enums";
import { RECORD_STATUSES } from "@/lib/validation/names";

// Os enums do Zod (usados na interface) não podem divergir dos do banco/Prisma.
const sorted = (values: readonly string[]) => [...values].sort();

describe("enums do Zod espelham os do Prisma", () => {
  it.each([
    ["RecordStatus", RECORD_STATUSES, RecordStatus],
    ["PrinterTechnology", PRINTER_TECHNOLOGIES, PrinterTechnology],
    ["MaterialType", MATERIAL_TYPES, MaterialType],
    ["WeightUnit", WEIGHT_UNITS, WeightUnit],
    ["ExtraItemCategory", EXTRA_ITEM_CATEGORIES, ExtraItemCategory],
    ["LaborOperationKind", LABOR_OPERATION_KINDS, LaborOperationKind],
    ["BillingType", BILLING_TYPES, BillingType],
    ["QuoteStatus", QUOTE_STATUSES, QuoteStatus],
  ])("%s", (_name, zodValues, prismaEnum) => {
    expect(sorted(zodValues)).toEqual(sorted(Object.values(prismaEnum)));
  });
});
