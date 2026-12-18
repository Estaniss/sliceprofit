import { z } from "zod";

export const personNameSchema = z
  .string()
  .trim()
  .min(1, "Informe seu nome.")
  .max(120, "Use no máximo 120 caracteres.");

export const organizationNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome da organização.")
  .max(120, "Use no máximo 120 caracteres.");

export const catalogNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome.")
  .max(120, "Use no máximo 120 caracteres.");

export const RECORD_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export const recordStatusSchema = z.enum(RECORD_STATUSES);
export type RecordStatusValue = (typeof RECORD_STATUSES)[number];
