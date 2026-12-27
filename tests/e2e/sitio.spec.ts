import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PRODUCT = "/equipos/iphone-15-128gb-demo-2";
const PAGES = ["/", "/equipos", PRODUCT, "/plan-canje", "/servicio-tecnico", "/asesor", "/agendar", "/comparar", "/comparar?equipos=iphone-15-128gb-demo-2,iphone-14-pro-256gb-demo-3", "/nosotros", "/preguntas-frecuentes", "/contacto", "/privacidad", "/terminos", "/creditos"];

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
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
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
  await page.getByText("Más filtros").click();
  await page.getByRole("combobox", { name: "Condición" }).focus();
  await page.getByRole("combobox", { name: "Condición" }).selectOption("usado");
  await expect(page).toHaveURL(/condicion=usado/);
  await expect(page.getByRole("combobox", { name: "Condición" })).toBeFocused();
  await page.getByRole("combobox", { name: "Orden" }).selectOption("precio-asc");
  await expect(page).toHaveURL(/orden=precio-asc/);
  await expect(page).toHaveURL(/condicion=usado/);
  await expect(page.getByTestId("product-card")).toHaveCount(5);
  await expect(page.getByTestId("product-card").first()).toContainText("USD 333");
  await page.reload();
  await expect(page.getByTestId("product-card")).toHaveCount(5);
  await page.getByRole("link", { name: "Quitar filtros" }).click();
  await expect(page.getByTestId("product-card")).toHaveCount(7);
  await expect(page.locator('select[name="condicion"]')).toHaveValue("");
});

test("la portada muestra una sola foto principal y las fotos citan su autor", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("section", { has: page.locator("h1") }).locator("img")).toHaveCount(1);
  await page.getByRole("link", { name: "Créditos de fotos" }).click();
  await expect(page.getByText("CC BY-SA 4.0").first()).toBeVisible();
});

test("entrega inmediata y por encargo se distinguen con sus condiciones", async ({ page }) => {
  await page.goto("/equipos?precioMax=1200");
  await page.getByRole("navigation", { name: "Ver" }).getByRole("link", { name: "Por encargo" }).click();
  await expect(page).toHaveURL(/precioMax=1200.*entrega=encargo/);
  await expect(page.getByTestId("product-card")).toHaveCount(4);
  await expect(page.getByText("Disponible por encargo")).toHaveCount(4);
  await page.goto("/equipos?entrega=inmediata");
  await expect(page.getByTestId("product-card")).toHaveCount(3);
  await page.getByTestId("product-card").first().getByRole("link").first().click();
  await expect(page.getByTestId("entrega")).toContainText("No necesita seña");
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
  await choose(page, "¿La pantalla tiene rayas?", "Ninguna");
  await choose(page, "¿Tiene golpes en los bordes?", "Roces chicos");
  await choose(page, "¿Cómo está la tapa trasera?", "Sin marcas");
  await expect(page.getByText("lo tomamos como detalles leves")).toBeVisible();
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

  await choose(page, "¿Le cambiaron o repararon algo?", "Sí");
  await next(page);
  await expect(page.getByText("Marcá al menos una pieza")).toBeVisible();
  await choose(page, "¿Qué le cambiaron?", "Batería");
  await next(page);

  // El equipo ya está elegido: se muestra, no se vuelve a preguntar.
  await expect(page.getByRole("region", { name: "Equipo que te interesa" })).toContainText("iPhone 15 128 GB");
  await expect(page.getByRole("heading", { name: "¿Con quién hablamos?" })).toBeVisible();
  await expect(page.getByLabel(/Celular/)).toHaveCount(0);
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Preparar solicitud" }).click();

  await expect(page.getByRole("heading", { name: "Tu solicitud está lista" })).toBeFocused();
  await expect(page.getByText("Hasta que no lo mandes, no nos llega")).toBeVisible();
  await expect(page.getByText("Estado: pendiente de evaluación")).toBeVisible();
  const message = page.getByLabel("Mensaje para enviar");
  await expect(message).toContainText("iPhone SE (3.ª gen.), 64 GB");
  await expect(message).toContainText(/Quiero llevarme: iPhone 15 128 GB.*DEMO-0?0?2/);
  await expect(message).toContainText(/Ref: C-[A-Z0-9]{6} · web-canje/);
});

test("el equipo elegido acompaña la visita y se cambia sin perder el formulario", async ({ page, context }) => {
  await context.route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto(PRODUCT);
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: /^Consultar/ }).filter({ visible: true }).first().click();
  await (await popup).close();
  await page.goto("/plan-canje");
  const summary = page.getByRole("region", { name: "Equipo que te interesa" });
  await expect(summary).toContainText("iPhone 15 128 GB");
  await page.getByLabel("Modelo").selectOption("iphone-13");
  await choose(page, "Capacidad", "128 GB");
  await page.getByLabel("Cambiar equipo").selectOption({ index: 0 });
  await expect(page.getByLabel("Modelo")).toHaveValue("iphone-13");
  await expect(page.getByRole("radio", { name: "128 GB" })).toBeChecked();
  const chosen = (await page.getByLabel("Cambiar equipo").locator("option:checked").textContent())!.split(",")[0]!;
  await page.goto("/contacto");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const second = page.waitForEvent("popup");
  await page.getByRole("main").getByRole("link", { name: /Instagram|Escrib|Consult/ }).first().click();
  await second;
  await page.bringToFront();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`Me interesa: ${chosen}`);
});

test("agendar desde la ficha mantiene el equipo aunque la agenda esté apagada", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto(PRODUCT);
  await page.getByRole("link", { name: "Agendar para verlo" }).click();
  await expect(page.getByRole("region", { name: "Equipo que te interesa" })).toContainText("iPhone 15 128 GB");
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByText("Elegí un día", { exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Ver o comprar un equipo" })).toBeChecked();
  const day = page.getByRole("group", { name: "Día" });
  const time = page.getByRole("group", { name: "Horario" });
  await expect(day.locator("label")).toHaveCount(6);
  await expect(day.getByText(/dom/)).toHaveCount(0);
  await day.getByText(/mar,? /).click();
  await expect(time.locator("label")).toHaveCount(16);
  await choose(page, "Horario", "17:30");
  await day.getByText(/sáb/).click();
  await expect(time.locator("label")).toHaveCount(6);
  await expect(time.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByText("Elegí un horario", { exact: true })).toBeVisible();
  await choose(page, "Horario", "12:30");
  await page.getByLabel("Tu nombre").fill("Ana");
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByText("Todavía no es un turno")).toBeVisible();
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Copiar y abrir Instagram" }).click();
  await popup;
  await page.bringToFront();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain("Me interesa: iPhone 15 128 GB");
  expect(message).toMatch(/Día: sábado,? .*\nHorario: 12:30/);
  expect(message).toMatch(/Ref: DEMO-\S+ · web-agenda/);
  expect(message.match(/Me interesa/g)).toHaveLength(1);
});

test("el aviso de copiado no tapa el botón y se va solo", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto(PRODUCT);
  const consult = page.getByRole("link", { name: /^Consultar/ }).filter({ visible: true }).first();
  const popup = page.waitForEvent("popup");
  await consult.click();
  await popup;
  await page.bringToFront();
  await expect(page.getByText("Copiamos tu mensaje")).toBeVisible();
  await consult.click({ trial: true });
  await expect(page.getByText("Copiamos tu mensaje")).toBeHidden({ timeout: 8000 });
});

test("compartir tiene nombre y copia el enlace", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(PRODUCT);
  await page.getByRole("button", { name: "Compartir" }).click();
  await expect(page.getByRole("button", { name: "Enlace copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(PRODUCT);
});

test("sin resultados ofrece pedir ese equipo con lo que se filtró", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await context.route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await page.goto("/equipos?precioMax=300&modelo=iphone-13-pro");
  const popup = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Pedir este equipo" }).click();
  await popup;
  await page.bringToFront();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain("Modelo: iPhone 13 Pro");
  expect(message).toContain("Presupuesto: hasta USD 300");
  expect(message).toContain("Ref: web-busqueda");
});

test("la barra de comparar deja quitar cualquier equipo", async ({ page }) => {
  await page.goto("/equipos");
  const boxes = page.getByRole("checkbox", { name: /^Comparar / });
  for (const i of [0, 1]) await boxes.nth(i).check();
  const remove = page.getByRole("complementary", { name: "Equipos para comparar" }).getByRole("button", { name: /^Quitar/ });
  for (const left of [1, 0]) {
    await remove.first().click();
    await expect(remove).toHaveCount(left);
  }
});

test("la portada no salta al cargar la tipografía", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const height = () => page.locator("h1").evaluate((h) => (h as HTMLElement).offsetHeight);
  const loaded = await height();
  await page.addStyleTag({ content: "h1 { font-family: 'Host respaldo' !important; }" });
  expect(Math.abs((await height()) - loaded)).toBeLessThan(8);
});

test("comparador: del catálogo al veredicto", async ({ page }) => {
  await page.goto("/equipos");
  const boxes = page.getByRole("checkbox", { name: /^Comparar / });
  for (const i of [0, 1]) await boxes.nth(i).check();
  await expect(boxes.nth(2)).toBeDisabled();
  await page.getByRole("link", { name: "Ver cuál conviene" }).click();
  await expect(page).toHaveURL(/equipos=.+,.+/);
  await expect(page.getByRole("heading", { name: "¿Qué te importa más?" }).or(page.getByRole("group", { name: "¿Qué te importa más?" })).first()).toBeVisible();
});

test("catálogo: valor de toma y dinero disponible achican la lista", async ({ page }) => {
  await page.goto("/equipos?toma=300");
  await expect(page.getByText("Tomamos tu equipo en")).toBeVisible();
  await page.getByLabel(/Cuánto podés sumar/).fill("100");
  await page.getByLabel(/Cuánto podés sumar/).press("Enter");
  await expect(page).toHaveURL(/aporte=100/);
  await expect(page.getByText("llegás a USD 400")).toBeVisible();
  const prices = await page.getByTestId("product-card").evaluateAll((cards) => cards.map((c) => Number(/USD ([\d.]+)/.exec(c.textContent!)![1]!.replace(".", ""))));
  expect(prices.length).toBeGreaterThan(0);
  expect(Math.max(...prices)).toBeLessThanOrEqual(400);
});

test("los enlaces cortos de Instagram llevan a su página", async ({ request }) => {
  for (const [from, to] of [["/canje", "/plan-canje"], ["/lista", "/equipos"], ["/bateria", "/servicio-tecnico"]] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toContain(to);
  }
});

test("servicio técnico: toma la falla del enlace y arma el pedido", async ({ page }) => {
  await page.goto("/servicio-tecnico?falla=bateria");
  await expect(page.getByRole("radio", { name: "Batería" })).toBeChecked();
  await page.getByLabel("Modelo").selectOption("iphone-13");
  await next(page);
  await page.getByLabel("¿Qué hace y desde cuándo?").fill("Dura poco");
  await choose(page, "¿Tiene golpes o roturas?", "No");
  await choose(page, "¿Se mojó?", "No sé");
  await choose(page, "¿Lo repararon antes?", "No");
  await next(page);
  await page.getByLabel("Tu nombre").fill("Leo");
  await page.getByRole("button", { name: "Preparar pedido" }).click();
  await expect(page.getByLabel("Mensaje para enviar")).toContainText("Falla: Batería");
  await expect(page.getByLabel("Mensaje para enviar")).toContainText("Qué le pasa: Dura poco");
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

test("celular: los tres caminos en la segunda pantalla y equipos en la primera del catálogo", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  const top = async (text: string) => (await page.getByText(text).first().boundingBox())!.y;
  const height = page.viewportSize()!.height;
  await page.goto("/");
  expect(await top("Quiero reparar mi iPhone")).toBeLessThan(height * 2);
  await expect(page.getByRole("link", { name: "Equipos disponibles", exact: true })).toHaveAttribute("href", "/equipos");
  await expect(page.locator("main").getByRole("link", { name: "Plan canje", exact: true })).toHaveAttribute("href", "/plan-canje");
  await expect(page.getByRole("link", { name: "Plan canje Cotizar mi iPhone" })).toHaveAttribute("href", "/plan-canje");
  await page.goto("/equipos");
  const cards = page.getByTestId("product-card");
  const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
  expect(first.y).toBeLessThan(height * 0.7);
  expect(second.y).toBe(first.y);
});

test("comparador: arranca con dos, cambia en el lugar y explica quién gana", async ({ page }) => {
  await page.goto("/comparar");
  const [first, second] = [page.getByLabel("Primer iPhone"), page.getByLabel("Segundo iPhone")];
  await first.selectOption("iphone-15-128gb-demo-2");
  await expect(page).toHaveURL(/equipos=iphone-15-128gb-demo-2,/);
  await second.selectOption("iphone-14-pro-256gb-demo-3");
  await expect(page).toHaveURL(/equipos=iphone-15-128gb-demo-2,iphone-14-pro-256gb-demo-3/);
  // Elegir el que está del otro lado los intercambia.
  await first.selectOption("iphone-14-pro-256gb-demo-3");
  await expect(page).toHaveURL(/equipos=iphone-14-pro-256gb-demo-3,iphone-15-128gb-demo-2/);
  await second.selectOption("iphone-14-pro-256gb-demo-3");
  await expect(page).toHaveURL(/equipos=iphone-15-128gb-demo-2,iphone-14-pro-256gb-demo-3/);
  const wants = page.getByRole("group", { name: "¿Qué te importa más?" });
  const result = page.getByTestId("mejor");
  await expect(result).toBeEmpty();
  await wants.getByText("Gastar menos").click();
  await expect(result).toContainText("Te conviene el iPhone 15 128 GB");
  await expect(result).toContainText("Te ahorrás USD 111");
  await wants.getByText("Fotos con zoom").click();
  await expect(result).toContainText("Están empatados");
  await wants.getByText("Más espacio").click();
  await expect(result).toContainText("Te conviene el iPhone 14 Pro 256 GB");
  await expect(result).toContainText("el otro gana en: gastar menos");
  // Cambiar un equipo no borra lo marcado.
  await second.selectOption("iphone-16-plus-128gb-demo-7");
  await expect(result).toContainText("iPhone 15 128 GB");
  await expect(wants.getByRole("checkbox", { checked: true })).toHaveCount(3);
});

test("cambiar un filtro conserva la entrega elegida arriba", async ({ page }) => {
  await page.goto("/equipos?entrega=inmediata");
  const toggle = page.getByText("Filtrar y ordenar");
  if (await toggle.isVisible()) await toggle.click();
  await page.getByRole("combobox", { name: "Presupuesto" }).selectOption("600");
  await expect(page).toHaveURL(/precioMax=600/);
  await expect(page).toHaveURL(/entrega=inmediata/);
});
