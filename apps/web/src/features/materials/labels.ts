import type { MATERIAL_TYPES, WEIGHT_UNITS } from "./schemas";

export const MATERIAL_TYPE_LABELS: Record<(typeof MATERIAL_TYPES)[number], string> = {
  PLA: "PLA",
  PLA_PLUS: "PLA+",
  PETG: "PETG",
  ABS: "ABS",
  ASA: "ASA",
  TPU: "TPU",
  CUSTOM: "Personalizado",
};

export const WEIGHT_UNIT_LABELS: Record<(typeof WEIGHT_UNITS)[number], string> = {
  G: "g",
  KG: "kg",
};
