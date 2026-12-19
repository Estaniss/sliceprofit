import type { BILLING_TYPES, EXTRA_ITEM_CATEGORIES, LABOR_OPERATION_KINDS } from "./schemas";

export const EXTRA_ITEM_CATEGORY_LABELS: Record<(typeof EXTRA_ITEM_CATEGORIES)[number], string> = {
  SCREW: "Parafuso",
  NUT: "Porca",
  MAGNET: "Ímã",
  INSERT: "Inserto",
  GLUE: "Cola",
  PAINT: "Tinta",
  SANDPAPER: "Lixa",
  PACKAGING: "Embalagem",
  OTHER: "Outro",
};

export const LABOR_OPERATION_KIND_LABELS: Record<(typeof LABOR_OPERATION_KINDS)[number], string> = {
  PREPARATION: "Preparação",
  SUPPORT_REMOVAL: "Remoção de suportes",
  SANDING: "Lixamento",
  PAINTING: "Pintura",
  GLUING: "Colagem",
  ASSEMBLY: "Montagem",
  FINISHING: "Acabamento",
  PACKAGING: "Embalagem",
  OTHER: "Outra",
};

export const BILLING_TYPE_LABELS: Record<(typeof BILLING_TYPES)[number], string> = {
  TIME: "Por tempo",
  FIXED: "Valor fixo",
};
