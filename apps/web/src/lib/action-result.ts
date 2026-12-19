export type FieldErrors = Record<string, string[] | undefined>;

/** Resultado das Server Actions. Em sucesso com navegação, a action redireciona em vez de retornar. */
export type ActionResult =
  | { ok: true; nextStep?: "confirm_email" }
  | { ok: false; error?: string; fieldErrors?: FieldErrors };
