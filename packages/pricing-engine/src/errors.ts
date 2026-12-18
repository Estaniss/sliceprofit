/** Entrada inválida para uma fórmula (ex.: peso zero). O motor nunca devolve NaN/Infinity. */
export class PricingInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingInputError";
  }
}
