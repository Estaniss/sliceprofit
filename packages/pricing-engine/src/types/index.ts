/** Valores monetários e medidas saem como TEXTO decimal (ex.: "123.45"): seguros para JSON/snapshot. */
export type DecimalText = string;

export type CostBreakdown = {
  /** Materiais (por tentativa). */
  materials: DecimalText;
  machineDepreciation: DecimalText;
  machineEnergy: DecimalText;
  machineMaintenance: DecimalText;
  /** Despesas indiretas rateadas pelas horas de máquina. */
  overhead: DecimalText;
  /** Mão de obra executada a cada tentativa de impressão. */
  laborAttempt: DecimalText;
  /** Acréscimo esperado das tentativas que falham (só sobre os custos por tentativa). */
  failureAllowance: DecimalText;
  /** Mão de obra por unidade finalizada (acabamento, embalagem): não sofre a taxa de falha. */
  laborUnit: DecimalText;
  /** Mão de obra do pedido, uma vez (preparação): dividida pela quantidade. */
  laborJob: DecimalText;
  extrasUnit: DecimalText;
  extrasJob: DecimalText;
};

export type Deductions = {
  taxes: DecimalText;
  marketplaceFee: DecimalText;
  paymentFee: DecimalText;
  /** Taxa fixa por transação (pedido). */
  fixedFee: DecimalText;
};

export type PriceEvaluation = {
  unitPrice: DecimalText;
  totalPrice: DecimalText;
  deductions: Deductions;
  /** Lucro depois de custos, impostos e taxas. */
  profit: DecimalText;
  /** Lucro / preço total, em %. */
  effectiveMarginPct: DecimalText;
  belowMinimum: boolean;
};

export type MaterialDetail = {
  label: string;
  gramsPerUnit: DecimalText;
  costPerGram: DecimalText;
  /** Fator aplicado ao consumo (1 + desperdício), ou 1 se a perda já está no consumo. */
  wasteFactor: DecimalText;
  costPerUnit: DecimalText;
};

export type PricingResult = {
  engineVersion: string;
  quantity: number;
  rates: {
    depreciationPerHour: DecimalText;
    energyPerHour: DecimalText;
    maintenancePerHour: DecimalText;
    machinePerHour: DecimalText;
    overheadPerHour: DecimalText;
    laborPerHour: DecimalText;
  };
  hours: {
    printPerUnit: DecimalText;
    printTotal: DecimalText;
    /** Horas de máquina esperadas considerando as falhas. */
    expectedPrintTotal: DecimalText;
  };
  materials: MaterialDetail[];
  costs: CostBreakdown;
  totalCost: DecimalText;
  unitCost: DecimalText;
  /** Parâmetros de venda usados; permitem reavaliar qualquer preço sem a entrada original. */
  pricing: {
    profitMarginPct: DecimalText;
    taxPct: DecimalText;
    marketplaceFeePct: DecimalText;
    paymentFeePct: DecimalText;
    fixedFee: DecimalText;
  };
  /** Preço com margem zero (impostos e taxas preservados). */
  minimum: PriceEvaluation;
  /** Preço com a margem desejada. */
  suggested: PriceEvaluation;
};

export type Discount =
  { type: "PERCENT"; value: DecimalText } | { type: "AMOUNT"; value: DecimalText };

export type DiscountResult = {
  requestedUnitPrice: DecimalText;
  /** True quando o desconto pedido levaria o preço abaixo do mínimo e foi limitado a ele. */
  clamped: boolean;
  final: PriceEvaluation;
};

export type BatchScenario = { quantity: number; result: PricingResult };
