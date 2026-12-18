import Decimal from "decimal.js";
import { z } from "zod";
import {
  decimalString,
  optionalPositiveInt,
  optionalText,
  positiveInt,
} from "@/lib/validation/decimal";
import { catalogNameSchema } from "@/lib/validation/names";

/** Somente FDM é habilitado para precificação no MVP; SLA/MSLA já são aceitos no cadastro. */
export const PRINTER_TECHNOLOGIES = ["FDM", "SLA", "MSLA"] as const;

export const printerSchema = z
  .object({
    name: catalogNameSchema,
    manufacturer: optionalText(120, "Fabricante"),
    model: optionalText(120, "Modelo"),
    technology: z.enum(PRINTER_TECHNOLOGIES, { error: "Escolha a tecnologia." }),
    purchasePrice: decimalString({
      label: "Valor de compra",
      integerDigits: 10,
      scale: 2,
      min: "0",
    }),
    lifespanHours: positiveInt("Vida útil (horas)", 1_000_000),
    averagePowerWatts: decimalString({
      label: "Potência média (W)",
      integerDigits: 6,
      scale: 2,
      min: "0",
      minExclusive: true,
    }),
    maintenanceCost: decimalString({
      label: "Custo de manutenção",
      integerDigits: 10,
      scale: 2,
      min: "0",
    }).default("0"),
    maintenanceIntervalHours: optionalPositiveInt("Intervalo de manutenção (horas)", 1_000_000),
  })
  .superRefine((value, ctx) => {
    if (new Decimal(value.maintenanceCost).gt(0) && value.maintenanceIntervalHours === null) {
      ctx.addIssue({
        code: "custom",
        path: ["maintenanceIntervalHours"],
        message: "Informe o intervalo de manutenção (horas) quando há custo de manutenção.",
      });
    }
  });

export type PrinterInput = z.input<typeof printerSchema>;
export type PrinterData = z.output<typeof printerSchema>;
