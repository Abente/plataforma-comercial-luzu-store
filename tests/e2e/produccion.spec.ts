import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

test("producción sin inventario no muestra nada ficticio", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByText("En este momento no hay equipos publicados")).toBeVisible();
  await expect(page.getByText("demostración")).toHaveCount(0);
  await expect(page.getByText("Lo que cuentan nuestros clientes")).toHaveCount(0);
  await page.goto("/equipos");
  await expect(page.getByTestId("product-card")).toHaveCount(0);
  expect((await request.get("/equipos/iphone-15-128gb-demo-2")).status()).toBe(404);
});

test("robots, sitemap, canónica y cabeceras", async ({ page, request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://sitio.test/sitemap.xml");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("https://sitio.test/plan-canje");
  expect(sitemap).not.toContain("demo");
  const response = await page.goto("/plan-canje");
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://sitio.test/plan-canje");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
});

test("lo que llega al navegador no contiene datos internos ni ficticios", () => {
  const hits = execSync(`grep -rliE "proveedor|imei|DEMO-0" .next/e2e-prod/static || true`).toString().trim();
  expect(hits).toBe("");
});

test("sin base conectada no existen ni el panel ni las integraciones", async ({ request }) => {
  for (const path of ["/admin", "/admin/ingresar", "/admin/ventas", "/admin/exportar/clientes", "/api/tareas/avisos", "/api/webhooks/whatsapp"]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
