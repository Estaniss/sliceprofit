import { expect, test } from "@playwright/test";

test("a página inicial carrega com a identidade do produto", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/SliceProfit/);
  await expect(page.getByRole("img", { name: /SliceProfit/ })).toBeVisible();
});

test("o endpoint de saúde responde", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
});
