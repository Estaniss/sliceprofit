const GENERIC = "Não foi possível concluir a operação. Tente novamente.";

/** Traduz erros do Supabase Auth em mensagens que não revelam a existência de contas. */
export function authErrorMessage(error: { code?: string } | null | undefined): string {
  switch (error?.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    case "weak_password":
      return "Essa senha é considerada fraca. Escolha uma senha mais forte.";
    case "same_password":
      return "A nova senha deve ser diferente da atual.";
    case "reauthentication_needed":
      return "Por segurança, solicite um novo link de recuperação de senha.";
    default:
      return GENERIC;
  }
}
