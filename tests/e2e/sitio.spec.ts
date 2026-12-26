import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PRODUCT = "/equipos/iphone-15-128gb-demo-2";
const PAGES = ["/", "/equipos", PRODUCT, "/plan-canje", "/servicio-tecnico", "/asesor", "/nosotros", "/preguntas-frecuentes", "/contacto", "/privacidad", "/terminos"];

const choose = (page: Page, group: string, option: string) =>
  page.getByRole("group", { name: group }).getByText(option, { exact: true }).click();
const next = (page: Page) => page.getByRole("button", { name: "Siguiente" }).click();

for (const path of PAGES) {
  test(`${path}: accesible, sin desborde ni errores`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() =>
      document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`)),
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("el catálogo no muestra vendidos, reservados ni sin confirmar", async ({ page, request }) => {
  await page.goto("/equipos");
  await expect(page.getByTestId("product-card")).toHaveCount(7);
  const html = (await page.content()) + (await (await request.get("/")).text());
  for (const sku of ["DEMO-090", "DEMO-091", "DEMO-092"]) expect(html).not.toContain(sku);
  for (const slug of ["iphone-15-pro-256gb-demo-90", "iphone-14-128gb-demo-91", "iphone-12-64gb-demo-92"]) {
    expect((await request.get(`/equipos/${slug}`)).status()).toBe(404);
  }
});

test("los filtros quedan en la URL y se pueden quitar", async ({ page }) => {
  await page.goto("/equipos");
  const toggle = page.getByText("Filtrar y ordenar");
  if (await toggle.isVisible()) await toggle.click();
  await page.getByRole("combobox", { name: "Condición" }).focus();
  await page.getByRole("combobox", { name: "Condición" }).selectOption("usado");
  await expect(page).toHaveURL(/condicion=usado/);
  await expect(page.getByRole("combobox", { name: "Condición" })).toBeFocused();
  await page.getByRole("combobox", { name: "Orden" }).selectOption("precio-asc");
  await expect(page).toHaveURL(/condicion=usado.*orden=precio-asc/);
  await expect(page.getByTestId("product-card")).toHaveCount(5);
  await expect(page.getByTestId("product-card").first()).toContainText("USD 333");
  await page.reload();
  await expect(page.getByTestId("product-card")).toHaveCount(5);
  await page.getByRole("link", { name: "Quitar filtros" }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(7);
  await expect(page.locator('select[name="condicion"]')).toHaveValue("");
});

test("plan canje: valida, adapta preguntas, conserva el avance y no promete recepción", async ({ page }) => {
  await page.goto("/plan-canje?equipo=iphone-15-128gb-demo-2");
  await next(page);
  await expect(page.getByText("Elegí tu modelo", { exact: true }).last()).toBeVisible();
  await expect(page.getByLabel("Modelo")).toBeFocused();
  await page.getByLabel("Modelo").selectOption("iphone-se-3");
  await choose(page, "Capacidad", "64 GB");
  await next(page);
  await expect(page.getByRole("heading", { name: "¿En qué estado está?" })).toBeFocused();

  await page.getByLabel("Capacidad máxima de la batería").fill("120");
  await choose(page, "Estado estético", "Detalles leves");
  await next(page);
  await expect(page.getByText("Ingresá un número entre 1 y 100")).toBeVisible();
  await page.getByLabel("Capacidad máxima de la batería").fill("86");
  await next(page);

  await expect(page.getByRole("group", { name: "Touch ID" })).toBeVisible();
  for (const g of ["Pantalla y táctil", "Touch ID", "Cámaras", "Carga"]) await choose(page, g, "Funciona bien");
  await page.getByRole("button", { name: "Atrás" }).click();
  await expect(page.getByLabel("Capacidad máxima de la batería")).toHaveValue("86");
  await page.reload();
  await expect(page.getByLabel("Capacidad máxima de la batería")).toHaveValue("86");
  await next(page);
  await next(page);

  await choose(page, "¿Lo repararon alguna vez?", "Sí");
  await next(page);
  await expect(page.getByText("Marcá al menos una pieza")).toBeVisible();
  await choose(page, "¿Qué le cambiaron?", "Batería");
  await next(page);

  await expect(page.getByLabel("Equipo que te interesa")).toHaveValue(/iPhone 15 128 GB/);
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Preparar solicitud" }).click();

  await expect(page.getByRole("heading", { name: "Tu solicitud está lista" })).toBeFocused();
  await expect(page.getByText("Hasta que no lo mandes, no nos llega")).toBeVisible();
  await expect(page.getByText("Estado: pendiente de evaluación")).toBeVisible();
  const message = page.getByLabel("Mensaje para enviar");
  await expect(message).toContainText("iPhone SE (3.ª gen.), 64 GB");
  await expect(message).toContainText(/Ref: C-[A-Z0-9]{6} · web-canje/);
});

test("servicio técnico: toma la falla del enlace y arma el pedido", async ({ page }) => {
  await page.goto("/servicio-tecnico?falla=bateria");
  await expect(page.getByRole("radio", { name: "Batería" })).toBeChecked();
  await page.getByLabel("Modelo").selectOption("iphone-13");
  await next(page);
  await page.getByLabel("¿Qué hace y desde cuándo?").fill("Se apaga sola con 30 por ciento");
  await choose(page, "¿Tiene golpes o roturas?", "No");
  await choose(page, "¿Se mojó?", "No sé");
  await choose(page, "¿Lo repararon antes?", "No");
  await next(page);
  await page.getByLabel("Tu nombre").fill("Leo");
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByLabel("Mensaje para enviar")).toContainText("Falla: Batería");
  await expect(page.getByLabel("Mensaje para enviar")).toContainText(/Ref: S-/);
});

test("si falla la conexión, avisa y no pierde lo cargado", async ({ page }) => {
  await page.goto("/servicio-tecnico?falla=pantalla");
  await page.getByLabel("Modelo").selectOption("iphone-13");
  await next(page);
  await page.getByLabel("¿Qué hace y desde cuándo?").fill("Pantalla con líneas verdes");
  for (const g of ["¿Tiene golpes o roturas?", "¿Se mojó?", "¿Lo repararon antes?"]) await choose(page, g, "No");
  await next(page);
  await page.getByLabel("Tu nombre").fill("Leo");
  await page.route("**/servicio-tecnico**", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByText("No pudimos preparar tu solicitud")).toBeVisible();
  await expect(page.getByLabel("Tu nombre")).toHaveValue("Leo");
});

test("asesor: hasta tres equipos con pros y contras", async ({ page }) => {
  await page.goto("/asesor");
  await page.getByLabel("Presupuesto en dólares").fill("800");
  await choose(page, "¿Tenés un iPhone para entregar?", "No");
  await next(page);
  await choose(page, "Uso principal", "Redes y fotos");
  await choose(page, "¿Cuánto te importa la cámara?", "Mucho");
  await choose(page, "¿Y la batería?", "Poco");
  await next(page);
  await choose(page, "¿Nuevo o usado?", "Me da igual");
  await choose(page, "Capacidad mínima", "Me da igual");
  await page.getByRole("button", { name: "Ver recomendaciones" }).click();
  await expect(page.getByTestId("recommendation")).toHaveCount(3);
  await expect(page.getByTestId("recommendation").first()).toContainText("iPhone 14 Pro");
  await expect(page.getByTestId("recommendation").first()).toContainText("Para tener en cuenta");
});

test("sin WhatsApp confirmado, consultar copia el mensaje y abre Instagram", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto(PRODUCT);
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: /^Consultar/ }).filter({ visible: true }).first().click();
  expect((await popup).url()).toBe("https://ig.me/m/luzu_store");
  await expect(page.getByText("Copiamos tu mensaje")).toBeVisible();
  await page.bringToFront();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("iPhone 15, 128 GB, usado");
});

test("se navega con teclado", async ({ page, isMobile }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Saltar al contenido" })).toBeFocused();
  const menu = page.getByRole("button", { name: "Abrir menú" });
  if (isMobile || (await menu.isVisible())) {
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Menú" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.click();
    await page.getByRole("dialog").getByRole("link", { name: "Plan canje" }).click();
    await expect(page).toHaveURL(/plan-canje/);
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});
