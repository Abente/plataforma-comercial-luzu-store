import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import sharp from "sharp";

/** Un día de trabajo completo, en el celular: cargar stock, recibir un canje, confirmar la visita, vender y medir. */
test.describe.configure({ mode: "serial" });

const ADMIN = ["admin@prueba.test", "prueba-admin-123"] as const;
const SELLER = ["venta@prueba.test", "prueba-venta-123"] as const;
const inTwoMonths = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
let admin: Page;
let client: Page;
let productUrl = "";
let slug = "";
let turnUrl = "";
let repairUrl = "";
let orderUrl = "";
let listUrl = "";

async function signIn(browser: Browser, [email, password]: readonly [string, string]) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin");
  await expect(page).toHaveURL(/ingresar/);
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByRole("navigation", { name: "Panel" })).toBeVisible();
  return page;
}
const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true, level: 2 }) });
const field = (scope: Page | Locator, name: string) => scope.locator(`[name="${name}"]:not([type=hidden])`);
const choose = (page: Page, group: string, option: string) => page.getByRole("group", { name: group }).getByText(option, { exact: true }).click();
const next = (page: Page) => page.getByRole("button", { name: "Siguiente" }).click();
const kpi = (page: Page, id: string) => page.locator(`[data-kpi=${id}]`);

test.beforeAll(async ({ browser }) => {
  client = await (await browser.newContext()).newPage();
});

test("una contraseña incorrecta no entra ni dice si el correo existe", async ({ page }) => {
  await page.goto("/admin/ingresar");
  for (const email of [ADMIN[0], "nadie@prueba.test"]) {
    await page.getByLabel("Correo").fill(email);
    await page.getByLabel("Contraseña").fill("incorrecta-123");
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "no coinciden" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ingresar" })).toBeEnabled();
  }
});

test("cargar un equipo, sumarle un costo, una foto y publicarlo", async ({ browser }) => {
  admin = await signIn(browser, ADMIN);
  await admin.goto("/admin/inventario/nuevo");
  await field(admin, "model_id").selectOption("iphone-15");
  await field(admin, "storage_gb").selectOption("128");
  await field(admin, "color").fill("Negro");
  await field(admin, "battery_pct").fill("88");
  await field(admin, "price_usd").fill("600");
  await field(admin, "published").check();
  await admin.getByRole("button", { name: "Crear equipo" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "necesitan costo y fecha" })).toBeVisible();
  await expect(field(admin, "color")).toHaveValue("Negro");
  await field(admin, "cost_usd").fill("450");
  await field(admin, "acquired_on").fill(new Date(Date.now() - 86_400_000).toISOString().slice(0, 10));
  await field(admin, "supplier").fill("PROVEEDOR-SECRETO");
  await field(admin, "imei").fill("IMEI-SECRETO");
  await admin.getByRole("button", { name: "Crear equipo" }).click();
  await expect(admin).toHaveURL(/inventario\/[0-9a-f-]{36}$/);
  productUrl = admin.url();

  await field(section(admin, "Costo final de la unidad"), "amount_usd").fill("20");
  await admin.getByRole("button", { name: "Agregar costo" }).click();
  await expect(section(admin, "Costo final de la unidad")).toContainText("USD 470");

  const photo = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: "#287a50" } }).jpeg().toBuffer();
  await admin.getByLabel(/Foto de esta unidad/).setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: photo });
  await admin.getByRole("button", { name: "Subir foto" }).click();
  await expect(admin.getByText("Foto cargada.")).toBeVisible();

  await client.goto("/equipos");
  await expect(client.getByTestId("product-card")).toHaveCount(0);
  await field(section(admin, "Estado y disponibilidad"), "status").selectOption("disponible");
  await admin.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(admin.getByText("Estado y stock confirmados.")).toBeVisible();

  await client.reload();
  const card = client.getByTestId("product-card");
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("img")).toHaveAttribute("src", /fotos/);
  expect(await card.getByRole("img").evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  slug = (await card.getByRole("link", { name: /iPhone 15/ }).first().getAttribute("href"))!;
  const html = await client.content();
  for (const secret of ["SECRETO", "USD 450", "USD 470", "cost_usd", "supplier"]) expect(html.includes(secret), secret).toBe(false);
});

test("pegar una lista de WhatsApp, revisarla y publicar solo lo elegido", async () => {
  await admin.goto("/admin/listas/ajustes");
  const supplier = admin.locator("form").filter({ hasText: "Crear proveedor" });
  await field(supplier, "name").fill("PROVEEDOR-SECRETO-B");
  await field(supplier, "default_currency").selectOption("USD");
  await supplier.getByRole("button").click();
  await expect(admin.locator("summary", { hasText: "PROVEEDOR-SECRETO-B" })).toBeVisible();
  const rule = admin.locator("form").filter({ hasText: "Agregar regla" });
  await field(rule, "kind").selectOption("recargo");
  await field(rule, "value").fill("20");
  await rule.getByRole("button").click();
  await expect(admin.getByText("Costo + 20%")).toBeVisible();

  await admin.goto("/admin/listas/criterio");
  await field(admin, "explanation").fill("Con esa batería salen enseguida");
  await field(admin, "verdict").selectOption("muy-buena");
  await field(admin, "min_battery").fill("90");
  await admin.getByRole("button", { name: "Enseñar este criterio" }).click();
  await expect(admin.getByText("«Con esa batería salen enseguida»")).toBeVisible();

  await admin.goto("/admin/listas");
  await field(admin, "supplier_id").selectOption({ label: "PROVEEDOR-SECRETO-B" });
  await field(admin, "list").fill("SELLADOS\n⭐ iPhone 16 128gb blanco $733\nUSADOS\niPhone 14 128gb azul 92% $433\n⭐ iPhone 13 Pro 128gb grafito $377\nGracias!");
  await field(admin, "valid_until").fill(inTwoMonths);
  await admin.getByRole("button", { name: "Leer lista" }).click();
  await expect(admin).toHaveURL(/listas\/[0-9a-f-]{36}$/);
  listUrl = admin.url();
  const rows = admin.getByTestId("fila");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("USD 880");
  await expect(rows.nth(0)).toContainText("Seleccionado");
  await expect(rows.nth(1)).toContainText("Tu criterio (muy buena oferta): Con esa batería salen enseguida");
  await expect(rows.nth(2)).toContainText("Falta la batería");
  await client.goto("/equipos");
  await expect(client.getByTestId("product-card")).toHaveCount(1);

  admin.on("dialog", (d) => void d.accept());
  await admin.getByRole("button", { name: "Publicar 2 y aplicar" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "datos incompletos" })).toBeVisible();
  await rows.nth(2).getByRole("link", { name: "Editar" }).click();
  await field(rows.nth(2), "battery_pct").fill("87");
  await rows.nth(2).getByRole("button", { name: "Guardar y dar por revisado" }).click();
  await expect(rows.nth(2)).toContainText("Revisado por vos");
  await admin.getByRole("button", { name: "Publicar 2 y aplicar" }).click();
  await expect(admin.getByRole("button", { name: "Deshacer importación" })).toBeVisible();

  await client.goto("/equipos?entrega=encargo");
  const cards = client.getByTestId("product-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText("Disponible por encargo");
  await client.goto((await cards.filter({ hasText: "iPhone 16" }).getByRole("link").first().getAttribute("href"))!);
  await expect(client.getByTestId("entrega")).toContainText("seña");
  await expect(client.getByRole("link", { name: "Agendar para verlo" })).toHaveCount(0);
  const html = await client.content();
  for (const secret of ["SECRETO", "733", "377", "433"]) expect(html.includes(secret), secret).toBe(false);
  await client.goto(slug);
  await expect(client.getByTestId("entrega")).toContainText("No necesita seña");

  await admin.goto("/admin");
  await expect(kpi(admin, "capital")).toContainText("USD 470");
  await expect(admin.locator('[data-supply="Ofertas vigentes"]')).toContainText("3");
  await expect(admin.locator('[data-supply="Publicados por encargo"]')).toContainText("2");
});

test("la misma lista no entra dos veces y un Excel también se lee", async () => {
  await admin.goto("/admin/listas");
  await field(admin, "supplier_id").selectOption({ label: "PROVEEDOR-SECRETO-B" });
  await field(admin, "file").setInputFiles("tests/fixtures/lista.xlsx");
  await field(admin, "scope").selectOption("parcial");
  await field(admin, "valid_until").fill(inTwoMonths);
  await admin.getByRole("button", { name: "Leer lista" }).click();
  await expect(admin).toHaveURL(/listas\/[0-9a-f-]{36}$/);
  await expect(admin.getByTestId("fila").first()).toContainText("Batería 86%");
  await expect(admin.getByTestId("fila").nth(1)).toContainText("USD 615");
  await admin.goto("/admin/listas");
  await field(admin, "supplier_id").selectOption({ label: "PROVEEDOR-SECRETO-B" });
  await field(admin, "file").setInputFiles("tests/fixtures/lista.xlsx");
  await field(admin, "valid_until").fill(inTwoMonths);
  await admin.getByRole("button", { name: "Leer lista" }).click();
  await expect(admin.getByRole("alert").filter({ hasText: "ya está cargada" })).toBeVisible();
});

test("cargar tablas de canje autorizadas", async () => {
  await admin.goto("/admin/configuracion");
  const s = section(admin, "Cotización de canjes");
  await field(s, "trade_battery_min").fill("80");
  await field(s, "auto_quote").check();
  await s.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(s.getByRole("status").first()).toContainText("Guardado");
  const value = s.locator("form").filter({ hasText: "Guardar valor" });
  await field(value, "model_id").selectOption("iphone-13");
  await field(value, "storage_gb").selectOption("128");
  await field(value, "value_usd").fill("300");
  await field(value, "valid_until").fill(inTwoMonths);
  await value.getByRole("button").click();
  await expect(value.getByRole("status")).toBeVisible();
  const discount = s.locator("form").filter({ hasText: "Guardar descuento" });
  await field(discount, "amount_usd").fill("30");
  await field(discount, "valid_until").fill(inTwoMonths);
  await discount.getByRole("button").click();
  await expect(discount.getByRole("status")).toBeVisible();
});

test("el cliente cotiza su canje y agenda sin repetir datos", async () => {
  await client.goto(`/plan-canje?equipo=${slug.split("/").pop()}`);
  await client.getByLabel("Modelo").selectOption("iphone-13");
  await choose(client, "Capacidad", "128 GB");
  await next(client);
  await client.getByLabel("Capacidad máxima de la batería").fill("90");
  await choose(client, "¿La pantalla tiene rayas?", "Ninguna");
  await choose(client, "¿Tiene golpes en los bordes?", "Roces chicos");
  await choose(client, "¿Cómo está la tapa trasera?", "Sin marcas");
  await expect(client.getByText("lo tomamos como detalles leves")).toBeVisible();
  await next(client);
  for (const g of ["Pantalla y táctil", "Face ID", "Cámaras", "Carga"]) await choose(client, g, "Funciona bien");
  await next(client);
  await choose(client, "¿Le cambiaron o repararon algo?", "No");
  await next(client);
  await client.getByLabel("Tu nombre").fill("Ana Prueba");
  await client.getByLabel(/Celular/).fill("11 2345 6789");
  await client.getByLabel(/usuario de Instagram/).fill("@ana.prueba");
  await client.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(client.getByRole("heading", { name: "Recibimos tu solicitud" })).toBeFocused();
  await expect(client.getByTestId("cotizacion")).toContainText("USD 270");
  await expect(client.getByTestId("cotizacion")).toContainText("USD 330");

  await client.getByRole("link", { name: "Agendá una visita" }).click();
  await expect(client.getByRole("region", { name: "Equipo que te interesa" })).toContainText("iPhone 15");
  await expect(client.getByLabel("Tu nombre")).toHaveValue("Ana Prueba");
  await expect(client.getByLabel("Celular")).toHaveValue("11 2345 6789");
  await expect(client.getByRole("radio", { name: "Entregar mi iPhone" })).toBeChecked();
  await client.getByRole("group", { name: "Día" }).locator("label").nth(1).click();
  await client.getByRole("group", { name: "Horario" }).locator("label").first().click();
  await client.getByRole("button", { name: "Pedir turno" }).click();
  await expect(client.getByRole("heading", { name: "Recibimos tu pedido de turno" })).toBeVisible();
  turnUrl = client.url();
  await expect(client.getByRole("main")).toContainText("Calle de Prueba 123, San Justo");
  expect((await client.request.get(`${turnUrl}/calendario`)).status()).toBe(404);
});

test("un horario tomado deja de ofrecerse", async () => {
  await client.goto("/agendar");
  await client.getByRole("group", { name: "Día" }).locator("label").nth(1).click();
  await expect(client.getByRole("group", { name: "Horario" }).locator("label").first()).not.toHaveText("10:00");
});

test("confirmado el turno se agrega al calendario, y la dirección es pública", async () => {
  await admin.goto("/admin");
  await expect(admin.getByRole("link", { name: /Sin responder\s*1/ })).toBeVisible();
  await expect(admin.getByText("@ana.prueba").first()).toBeVisible();
  await admin.goto("/admin/turnos");
  await admin.getByRole("button", { name: "Confirmar", exact: true }).click();
  await expect(admin.getByText("Confirmado", { exact: true })).toBeVisible();
  await client.goto(turnUrl);
  await expect(client.getByRole("main").getByText("Calle de Prueba 123")).toBeVisible();
  const ics = await (await client.request.get(`${turnUrl}/calendario`)).text();
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("LOCATION:Calle de Prueba 123");
  await client.goto("/contacto");
  await expect(client.getByRole("main")).toContainText("Calle de Prueba 123, San Justo");
});

test("venta con canje: ganancia y capital sin contar dos veces", async () => {
  await admin.goto("/admin/clientes?q=ana");
  await admin.getByRole("link", { name: /Ana Prueba/ }).click();
  await expect(admin.getByText("Cotización preliminar: USD 270")).toBeVisible();
  await admin.goto(productUrl);
  await admin.getByRole("link", { name: "Registrar venta" }).click();
  await field(admin, "lead_id").selectOption({ label: "Ana Prueba, @ana.prueba, 11 2345 6789" });
  await field(admin, "evidence").fill("Recibo de prueba 1");
  await field(admin, "trade").check();
  await field(admin, "trade_usd").fill("270");
  await field(admin, "trade_model").selectOption("iphone-13");
  await field(admin, "trade_storage").selectOption("128");
  await field(admin, "trade_color").fill("Azul");
  await field(admin, "paid").check();
  await admin.getByRole("button", { name: "Registrar venta" }).click();
  await expect(admin).toHaveURL(/\/admin\/ventas$/);
  await expect(admin.getByText("Gana USD 130")).toBeVisible();

  await admin.goto("/admin");
  await expect(kpi(admin, "facturacion")).toContainText("USD 600");
  await expect(kpi(admin, "facturacion")).toContainText("En dinero: USD 330");
  await expect(kpi(admin, "bruta")).toContainText("USD 130");
  await expect(kpi(admin, "canjes")).toContainText("1");
  await expect(kpi(admin, "capital")).toContainText("USD 270");
  await expect(kpi(admin, "conversion")).toContainText("100,0%");
  expect((await client.request.get(slug)).status()).toBe(404);
});

test("cada indicador abre su listado", async () => {
  await admin.goto("/admin");
  const hrefs = await admin.locator("[data-kpi] a").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  expect(hrefs).toHaveLength(11);
  for (const href of hrefs) expect((await admin.request.get(href)).status(), href).toBe(200);
});

test("orden de reparación con enlace privado para el cliente", async () => {
  await admin.goto("/admin/reparaciones/nueva");
  await field(admin, "lead_id").selectOption({ index: 1 });
  await field(admin, "model_id").selectOption("iphone-12");
  await field(admin, "service").selectOption("bateria");
  await field(admin, "fault").fill("Se apaga");
  await field(admin, "internal_note").fill("NOTA-INTERNA");
  await admin.getByRole("button", { name: "Crear orden" }).click();
  await expect(admin).toHaveURL(/reparaciones\/[0-9a-f-]{36}$/);
  await field(admin, "status").selectOption("en-reparacion");
  await admin.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(admin.getByText("haya aprobado")).toBeVisible();
  await field(admin, "price_usd").fill("80");
  await field(admin, "approved").check();
  await admin.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(admin.getByText("con flex o sin flex")).toBeVisible();
  await field(admin, "variant").selectOption("con-flex");
  await admin.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(admin.getByText("Guardado.")).toBeVisible();
  await field(admin, "cost_usd").fill("37");
  await admin.getByRole("button", { name: "Guardar costo" }).click();
  await expect(admin.getByText("Guardado.")).toHaveCount(2);

  await admin.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await admin.getByRole("button", { name: "Copiar enlace para el cliente" }).click();
  await expect(admin.getByText("Copiado")).toBeVisible();
  repairUrl = await admin.evaluate(() => navigator.clipboard.readText());
  const response = await client.goto(repairUrl);
  expect(response!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(client.getByRole("heading", { level: 1, name: "En reparación" })).toBeVisible();
  await expect(client.getByText("USD 80")).toBeVisible();
  const html = await client.content();
  for (const secret of ["NOTA-INTERNA", "USD 37", "Ana Prueba", "2345"]) expect(html.includes(secret), secret).toBe(false);
  expect((await client.request.get(repairUrl.replace(/.$/, (c) => (c === "0" ? "1" : "0")))).status()).toBe(404);
});

test("un encargo completo: disponibilidad, seña, recepción y venta", async ({ browser }) => {
  const seller = await signIn(browser, SELLER);
  await seller.goto("/admin/encargos/nuevo");
  await field(seller, "product_id").selectOption({ index: 1 });
  await field(seller, "lead_id").selectOption({ index: 1 });
  await field(seller, "price").fill("880");
  await seller.getByRole("button", { name: "Crear encargo" }).click();
  await expect(seller).toHaveURL(/encargos\/[0-9a-f-]{36}$/);
  orderUrl = seller.url();
  const step = (name: string) => seller.getByRole("button", { name, exact: true }).click();
  const status = seller.locator("main p").filter({ hasText: /E-[A-Z0-9]+/ }).first();
  await expect(seller.getByRole("button", { name: "Pendiente de seña" })).toHaveCount(0);
  await step("Disponibilidad confirmada");
  await step("Pendiente de seña");
  await field(seller, "amount").fill("200");
  await field(seller, "evidence").fill("Vista en la cuenta");
  await field(seller, "verified").check();
  await step("Registrar seña acreditada");
  await expect(seller.getByText("USD 680")).toBeVisible();
  await expect(seller.getByText("Sin fecha", { exact: true })).toBeVisible();
  await admin.goto("/admin");
  await expect(kpi(admin, "facturacion")).toContainText("USD 600");
  await expect(admin.locator('[data-supply="Saldos por cobrar"]')).toContainText("USD 680");
  for (const s of ["Pedido realizado", "Recibido", "En revisión", "Listo para retirar"]) {
    await step(s);
    await expect(status).toContainText(s);
  }
  const html = await seller.content();
  for (const secret of ["SECRETO", "733"]) expect(html.includes(secret), secret).toBe(false);
  await seller.getByRole("link", { name: "Registrar entrega y venta" }).click();
  await field(seller, "evidence").fill("Saldo en efectivo");
  await field(seller, "paid").check();
  await seller.getByRole("button", { name: "Registrar venta" }).click();
  await expect(seller).toHaveURL(/\/admin\/ventas$/);
  await admin.goto("/admin");
  await expect(kpi(admin, "facturacion")).toContainText("USD 1.480");
  await expect(admin.locator('[data-supply="Saldos por cobrar"]')).toContainText("USD 0");
});

test("el vendedor no ve costos ni entra a lo del administrador", async ({ browser }) => {
  const seller = await signIn(browser, SELLER);
  await expect(seller.getByText("Números del negocio")).toHaveCount(0);
  for (const path of ["/admin/gastos", "/admin/configuracion", "/admin/inventario/nuevo", "/admin/exportar/clientes", "/admin/listas", "/admin/listas/ofertas", "/admin/listas/criterio"]) {
    expect((await seller.request.get(path)).status(), path).toBe(404);
  }
  for (const path of ["/admin/inventario", "/admin/inventario?estado=vendido", "/admin/ventas", productUrl]) {
    await seller.goto(path);
    const html = await seller.content();
    for (const secret of ["SECRETO", "Costo", "USD 470", "Gana "]) expect(html.includes(secret), `${path}: ${secret}`).toBe(false);
  }
  await seller.getByRole("button", { name: "Salir" }).click();
  await expect(seller).toHaveURL(/ingresar/);
  await seller.goto("/admin/clientes");
  await expect(seller).toHaveURL(/ingresar/);
});

test("integraciones: exigen firma y no aceptan pedidos sueltos", async ({ request }) => {
  expect((await request.get("/api/tareas/avisos")).status()).toBe(401);
  const run = await request.get("/api/tareas/avisos", { headers: { authorization: "Bearer cron-solo-para-pruebas-automaticas" } });
  expect(await run.json()).toMatchObject({ delivered: 0 });
  const data = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: "5491123456789" }] } }] }] });
  expect((await request.post("/api/webhooks/whatsapp", { data, headers: { "content-type": "application/json" } })).status()).toBe(401);
  const signature = `sha256=${createHmac("sha256", "wa-solo-para-pruebas").update(data).digest("hex")}`;
  expect((await request.post("/api/webhooks/whatsapp", { data, headers: { "content-type": "application/json", "x-hub-signature-256": signature } })).status()).toBe(200);
  expect((await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=otro&hub.challenge=1")).status()).toBe(404);
  await admin.goto("/admin/clientes?q=ana");
  await admin.getByRole("link", { name: /Ana Prueba/ }).click();
  await expect(admin.getByText(/Conversación iniciada el/)).toBeVisible();
});

test("los horarios públicos se editan en el panel", async () => {
  await admin.goto("/admin/configuracion");
  const hours = admin.getByLabel("Horarios (públicos)");
  await expect(hours).toHaveValue("Lunes a viernes: 10 a 18\nSábados: 10 a 13\nDomingos: cerrado");
  const form = admin.locator("form").filter({ has: hours });
  await hours.fill("de lunes a viernes");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(form.getByText("Un renglón por día")).toBeVisible();
  await hours.fill("Lunes a viernes: 9 a 17");
  await form.getByRole("button", { name: "Guardar" }).click();
  await expect(async () => {
    await client.goto("/contacto");
    await expect(client.getByRole("main")).toContainText("Lunes a viernes: 9 a 17", { timeout: 1000 });
  }).toPass();
});

test("sin WhatsApp cargado, consultar copia el mensaje, abre Instagram y el aviso no tapa el botón", async () => {
  await client.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await client.context().route("https://ig.me/**", (r) => r.fulfill({ body: "ok" }));
  await client.goto("/contacto");
  const write = client.getByRole("main").getByRole("link", { name: "Escribir por Instagram" });
  const popup = client.waitForEvent("popup");
  await write.click();
  expect((await popup).url()).toBe("https://ig.me/m/luzu_store");
  await client.bringToFront();
  await expect(client.getByText("Copiamos tu mensaje")).toBeVisible();
  expect(await client.evaluate(() => navigator.clipboard.readText())).toContain("Ref:");
  await write.click({ trial: true });
  await expect(client.getByText("Copiamos tu mensaje")).toBeHidden({ timeout: 8000 });
});

test("todas las pantallas del panel: accesibles y sin desborde en el celular", async () => {
  test.setTimeout(120_000);
  const lead = await (async () => {
    await admin.goto("/admin/clientes");
    return admin.locator("main li a").first().getAttribute("href");
  })();
  const paths = ["/admin", "/admin/clientes", lead!, "/admin/clientes/nuevo", "/admin/inventario", "/admin/inventario/nuevo", productUrl, "/admin/ventas", "/admin/ventas/nueva",
    "/admin/turnos", "/admin/reparaciones", "/admin/reparaciones/nueva", "/admin/gastos", "/admin/configuracion", "/admin/listas", listUrl, "/admin/listas/ofertas", "/admin/listas/criterio", "/admin/listas/resultados", "/admin/listas/ajustes", "/admin/encargos", "/admin/encargos/nuevo", orderUrl, turnUrl, repairUrl, "/agendar", "/", "/equipos"];
  for (const path of paths) {
    await admin.goto(path);
    expect.soft(await admin.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(admin.viewportSize()!.width);
    const { violations } = await new AxeBuilder({ page: admin }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect.soft(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]!.html}`)).toEqual([]);
  }
});

test("exportación en CSV solo con sesión de administrador", async ({ request }) => {
  const csv = await (await admin.request.get("/admin/exportar/clientes")).text();
  expect(csv).toContain("ana.prueba");
  expect(await (await request.get("/admin/exportar/clientes")).text()).not.toContain("ana.prueba");
});
