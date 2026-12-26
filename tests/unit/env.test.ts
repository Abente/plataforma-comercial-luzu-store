import { afterEach, describe, expect, it, vi } from "vitest";

const load = async (vars: Record<string, string>) => {
  vi.resetModules();
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  return (await import("@/config/env")).env;
};
afterEach(() => vi.unstubAllEnvs());

describe("entorno", () => {
  it("prohíbe datos de demostración en producción", async () => {
    await expect(load({ INVENTORY_SOURCE: "demo" })).rejects.toThrow("prohibido en producción");
    await expect(load({ INVENTORY_SOURCE: "demo", APP_ENV: "preview", VERCEL_ENV: "production" })).rejects.toThrow();
  });
  it("solo indexa producción con dominio propio", async () => {
    expect((await load({ APP_ENV: "production" })).isIndexable).toBe(false);
    expect((await load({ APP_ENV: "preview", SITE_URL: "https://x.test" })).isIndexable).toBe(false);
    expect((await load({ APP_ENV: "production", SITE_URL: "https://x.test" })).isIndexable).toBe(true);
  });
});
