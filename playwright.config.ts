import { defineConfig, devices } from "@playwright/test";

const url = (port: number) => `http://localhost:${port}`;
const DEMO = 3200;
const PROD = 3201;
const PANEL = 3202;

// Con --project=x solo se levanta el servidor que ese proyecto usa.
const chosen = process.argv.flatMap((a, i) => (a.startsWith("--project=") ? [a.slice(10)] : a === "--project" ? [process.argv[i + 1]] : []));
const needed = (port: number) =>
  chosen.length === 0 || chosen.some((p) => port === (p === "panel" ? PANEL : p === "produccion" ? PROD : DEMO));

/**
 * Tres servidores sobre builds reales: "demo" con equipos ficticios, "prod" con la configuración
 * de producción, y "panel" con una base Postgres descartable.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: { trace: "retain-on-failure", locale: "es-AR" },
  projects: [
    { name: "movil", use: { ...devices["Pixel 7"], baseURL: url(DEMO) }, testIgnore: /produccion|panel/ },
    { name: "tablet", use: { viewport: { width: 820, height: 1180 }, baseURL: url(DEMO) }, testIgnore: /produccion|panel/ },
    { name: "escritorio", use: { viewport: { width: 1440, height: 900 }, baseURL: url(DEMO) }, testIgnore: /produccion|panel/ },
    { name: "panel", use: { ...devices["Pixel 7"], baseURL: url(PANEL) }, testMatch: /panel/ },
    { name: "produccion", use: { viewport: { width: 1280, height: 800 }, baseURL: url(PROD) }, testMatch: /produccion/ },
  ],
  webServer: ([
    {
      command: `tests/db/with-db.sh 55433 tests/e2e/panel-server.sh ${PANEL}`,
      url: url(PANEL),
      timeout: 240_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
      env: {
        APP_ENV: "production", INVENTORY_SOURCE: "database", SITE_URL: url(PANEL), NEXT_DIST_DIR: ".next/e2e-panel",
        APP_SECRET: "secreto-solo-para-pruebas-automaticas", CRON_SECRET: "cron-solo-para-pruebas-automaticas", N8N_WEBHOOK_URL: "http://127.0.0.1:9/no-existe",
        N8N_WEBHOOK_SECRET: "n8n-solo-para-pruebas-automaticas", WHATSAPP_APP_SECRET: "wa-solo-para-pruebas", WHATSAPP_VERIFY_TOKEN: "verificar-solo-pruebas",
      },
    },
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
  ] as const).filter((server) => needed(Number(new URL(server.url).port))).map((server) => ({ ...server })),
});
