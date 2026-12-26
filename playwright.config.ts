import { defineConfig, devices } from "@playwright/test";

const url = (port: number) => `http://localhost:${port}`;
const DEMO = 3200;
const PROD = 3201;

/**
 * Dos servidores sobre builds reales: "demo" con equipos ficticios y "prod" con la
 * configuración de producción, para comprobar que ahí no aparece nada ficticio.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: { trace: "retain-on-failure", locale: "es-AR" },
  projects: [
    { name: "movil", use: { ...devices["Pixel 7"], baseURL: url(DEMO) }, testIgnore: /produccion/ },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 }, baseURL: url(DEMO) }, testIgnore: /produccion/ },
    { name: "escritorio", use: { viewport: { width: 1440, height: 900 }, baseURL: url(DEMO) }, testIgnore: /produccion/ },
    { name: "produccion", use: { viewport: { width: 1280, height: 800 }, baseURL: url(PROD) }, testMatch: /produccion/ },
  ],
  webServer: [
    {
      command: `npx next build && npx next start -p ${DEMO}`,
      url: url(DEMO),
      timeout: 180_000,
      env: { APP_ENV: "preview", INVENTORY_SOURCE: "demo", NEXT_DIST_DIR: ".next/e2e-demo" },
    },
    {
      command: `npx next build && npx next start -p ${PROD}`,
      url: url(PROD),
      timeout: 180_000,
      env: { APP_ENV: "production", INVENTORY_SOURCE: "file", SITE_URL: "https://sitio.test", NEXT_DIST_DIR: ".next/e2e-prod" },
    },
  ],
});
