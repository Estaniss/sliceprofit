export const dynamic = "force-dynamic";

// Verificação de vida da aplicação. Não acessa banco nem serviços externos.
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
