export type InputIssue = { path: string; message: string };

/** Entrada inválida para uma fórmula ou cálculo. O motor nunca devolve NaN/Infinity. */
export class PricingInputError extends Error {
  constructor(
    message: string,
    public readonly issues: readonly InputIssue[] = [],
  ) {
    super(message);
    this.name = "PricingInputError";
  }
}

/** A tecnologia existe no domínio, mas ainda não tem fórmulas (SLA/MSLA). */
export class UnsupportedTechnologyError extends PricingInputError {
  constructor(technology: string) {
    super(`Tecnologia ${technology} ainda não é suportada na precificação (somente FDM).`, [
      { path: "printer.technology", message: "Somente FDM é suportada nesta versão." },
    ]);
    this.name = "UnsupportedTechnologyError";
  }
}
