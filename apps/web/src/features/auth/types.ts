export type FieldErrors = Record<string, string[] | undefined>;

/** Resultado das Server Actions de autenticação. Em caso de sucesso com navegação, a action redireciona. */
export type ActionResult =
  | { ok: true; nextStep?: "confirm_email" }
  | { ok: false; error?: string; fieldErrors?: FieldErrors };
