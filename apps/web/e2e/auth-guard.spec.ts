import { expect, test } from "@playwright/test";

// Não dependem de um projeto Supabase: sem sessão, o proxy decide sem chamar a rede.

test("área privada redireciona visitante ao login preservando o destino", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fapp$/);
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
});

test("redefinir senha sem sessão de recuperação volta para recuperar senha", async ({ page }) => {
  await page.goto("/redefinir-senha");
  await expect(page).toHaveURL(/\/recuperar-senha$/);
});

test("login valida campos antes de enviar", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
  await expect(page.getByText("Informe sua senha.")).toBeVisible();
});

test("cadastro valida confirmação de senha", async ({ page }) => {
  await page.goto("/cadastrar");
  await page.getByLabel("Seu nome").fill("Ana");
  await page.getByLabel("Nome da sua organização").fill("Oficina 3D");
  await page.getByLabel("E-mail").fill("ana@exemplo.com");
  await page.getByLabel("Senha (8 a 72 caracteres)").fill("senha-segura-1");
  await page.getByLabel("Confirmar senha").fill("outra-senha-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("As senhas não coincidem.")).toBeVisible();
});
