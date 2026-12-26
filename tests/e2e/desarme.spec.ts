import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const canvas = (page: Page) => page.getByTestId("desarme").locator("canvas");
const frame = async (page: Page) => Number((await canvas(page).getAttribute("data-frame")) ?? -1);

/** Lleva el scroll a una fracción del recorrido de la escena fija. */
const scrub = (page: Page, progress: number) =>
  page.getByTestId("desarme").evaluate((track: HTMLElement, p) => {
    const scene = track.firstElementChild as HTMLElement;
    const top = parseFloat(getComputedStyle(scene).top);
    const start = track.getBoundingClientRect().top + scrollY - top;
    scrollTo(0, start + (track.offsetHeight - scene.offsetHeight) * p);
  }, progress);

/** Espera a que el cuadro quede quieto y devuelve su número y una huella de los píxeles. */
async function settled(page: Page, expected: number) {
  await expect.poll(() => frame(page), { timeout: 15_000 }).toBe(expected);
  return canvas(page).evaluate((c: HTMLCanvasElement) => c.toDataURL());
}

test("desarme: avanza con el scroll y vuelve exactamente igual al subir", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    const w = window as unknown as { cls: number };
    w.cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { value: number })[]) w.cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const labels = page.getByRole("list", { name: "Piezas del equipo" });
  const scene = page.getByTestId("desarme").locator("> div");

  // 0,03 y 0,86 son los topes del desarme: a mitad de camino corresponde el cuadro 50.
  const stops: [number, number][] = [[0, 0], [0.2382, 25], [0.4492, 50], [0.6523, 74], [1, 99]];
  const down: string[] = [];
  const tops: number[] = [];
  for (const [progress, expected] of stops) {
    await scrub(page, progress);
    down.push(await settled(page, expected));
    tops.push(Math.round((await scene.boundingBox())!.y));
  }
  expect(new Set(down).size).toBe(stops.length);
  expect(new Set(tops).size).toBe(1);
  await expect(labels).toHaveCSS("opacity", "1");
  await expect(page.getByText("Cada pieza, a la vista")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include("[data-testid=desarme]").withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  for (const [i, [progress, expected]] of [...stops.entries()].reverse()) {
    await scrub(page, progress);
    expect(await settled(page, expected), `cuadro ${expected} al subir`).toBe(down[i]);
  }
  await expect(labels).toHaveCSS("opacity", "0");
  expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.02);
});

test("desarme: la secuencia no se descarga hasta acercarse y se puede seguir de largo", async ({ page }) => {
  const requests: string[] = [];
  // El primer cuadro es una imagen diferida común: el navegador puede adelantarla. La secuencia, no.
  page.on("request", (r) => /\/img\/desarme\/.*(?<!000)\.webp/.test(r.url()) && requests.push(r.url()));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(requests).toEqual([]);
  await page.getByRole("heading", { name: "Preguntas frecuentes" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { name: "Preguntas frecuentes" })).toBeInViewport();
});

test("desarme: con movimiento reducido muestra el despiece quieto, con sus nombres", async ({ page }) => {
  const requests = new Set<string>();
  page.on("request", (r) => r.url().includes("/img/desarme/") && requests.add(r.url()));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const track = page.getByTestId("desarme");
  await track.scrollIntoViewIfNeeded();
  await expect(track.getByRole("img", { name: /desarmado/ })).toBeVisible();
  await expect(page.getByRole("list", { name: "Piezas del equipo" })).toHaveCSS("opacity", "1");
  await expect(canvas(page)).toBeHidden();
  expect((await track.boundingBox())!.height).toBeLessThan(1400);
  await page.waitForTimeout(300);
  expect([...requests].map((u) => u.slice(-8))).toEqual(["099.webp"]);
});
