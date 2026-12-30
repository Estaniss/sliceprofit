/** Erros de domínio dos serviços. As Server Actions os convertem em respostas para a interface. */

export class ForbiddenError extends Error {
  constructor(message = "Você não tem permissão para esta ação.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Registro não encontrado.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(public readonly fieldErrors: Record<string, string[] | undefined>) {
    super("Dados inválidos.");
    this.name = "ValidationError";
  }
}

/** A operação não é permitida no estado atual (ex.: editar um orçamento já enviado). */
export class ConflictError extends Error {
  constructor(message = "A operação não é permitida no estado atual.") {
    super(message);
    this.name = "ConflictError";
  }
}
