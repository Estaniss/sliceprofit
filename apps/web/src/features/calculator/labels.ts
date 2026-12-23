export const SCOPE_LABELS = {
  UNIT: "Por unidade finalizada",
  JOB: "Uma vez no pedido",
  ATTEMPT: "A cada tentativa de impressão",
} as const;

export const EXTRA_SCOPE_LABELS = {
  UNIT: "Por unidade",
  JOB: "Uma vez no pedido",
} as const;

/** Rótulos das linhas de custo, na ordem em que aparecem no resultado. */
export const COST_LABELS = [
  ["materials", "Materiais"],
  ["machineDepreciation", "Depreciação da impressora"],
  ["machineEnergy", "Energia elétrica"],
  ["machineMaintenance", "Manutenção da impressora"],
  ["overhead", "Despesas indiretas (rateio)"],
  ["laborAttempt", "Mão de obra por tentativa"],
  ["failureAllowance", "Falhas de impressão (custo esperado)"],
  ["laborUnit", "Mão de obra por unidade (acabamento)"],
  ["laborJob", "Mão de obra do pedido (preparação)"],
  ["extrasUnit", "Extras por unidade"],
  ["extrasJob", "Extras do pedido"],
] as const;
