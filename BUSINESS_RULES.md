# Reglas de negocio

Fuentes: LUZU_CONTEXT.md (26/12/2026) y el prompt maestro. Tres categorías que no se mezclan. Una regla pasa de B o C a la A solo cuando el responsable la confirma; anotar la fecha.

## A. Vigentes: aplicadas en el código

| Regla | Dónde |
|---|---|
| Solo se publican equipos `disponible` **y** autorizados | `domain/product.ts` `isPubliclyVisible` |
| Si la confirmación de stock vence, el equipo se oculta | ídem, `INVENTORY_MAX_AGE_HOURS` |
| Si la fuente de inventario falla, no se ofrece nada | `services/catalog.ts` |
| Costo, margen, proveedor e IMEI no se publican: una fila que los trae se rechaza | `inventoryRecordSchema` |
| Consultar no reserva | ficha, FAQ y términos |
| Precios en USD; se puede pagar en USD o ARS; no hay cuotas | ficha y FAQ |
| Un canje queda "pendiente de evaluación" salvo que haya tablas cargadas, vigentes y activadas por un admin; ahí la web muestra una estimación preliminar | `domain/quote.ts` |
| El cliente no califica el estado: responde qué se ve en pantalla, bordes y tapa, y manda la peor respuesta. La escala es una propuesta, falta que Pedro la confirme | `cosmeticOf` en `domain/requests.ts` |
| Si falta un descuento, el equipo fue reparado o el cliente no sabe un dato, no se estima: lo evalúa una persona | `domain/quote.ts` |
| La dirección, los horarios y el WhatsApp son públicos y se informan siempre (confirmado 27/12/2026) | `content/business.json`; con base conectada, Configuración |
| Turnos cada media hora: lunes a viernes de 10 a 18, sábados de 10 a 13, domingos cerrado | `visitTimes` en `domain/requests.ts`; con base conectada, la disponibilidad del panel |
| Un turno no reserva el equipo | agenda y panel |
| Una venta exige comprobante y pago acreditado | `register_sale` |
| Lo de proveedores no es capital propio | `metrics` |
| No se repara sin presupuesto aprobado; en baterías hay que indicar con o sin flex | `updateRepair` |
| La cotización definitiva exige revisión física | `domain/quote.ts` |
| Una falla no se traduce sola en una reparación ni en un precio | `/servicio-tecnico` |
| La garantía se informa por equipo; si falta, se dice que se confirma | ficha |
| Sin testimonios con fuente y consentimiento, la sección no existe | `testimonialsSchema` |
| Clic, conversación, visita y venta se cuentan por separado | panel |

### Inventario híbrido, señas y encargos (confirmadas por el propietario, 26/12/2026)

Tienen prioridad sobre cualquier supuesto anterior. Las hace cumplir la base (`20261227100000_abastecimiento.sql`), con pruebas en `tests/db/abastecimiento.test.sql`.

| Regla | Cómo se cumple |
|---|---|
| Stock propio: entrega inmediata, sin seña, con cita previa | `create_order` rechaza unidades propias |
| Oferta de proveedor: solo por encargo y con seña previa | `products.delivery` se calcula del origen, no se escribe |
| Una oferta nunca pasa a entrega inmediata sin haberse comprado | Trigger `origin_guard`; solo `acquire_offer` o la recepción de un encargo crean la unidad |
| No se pide seña antes de confirmar disponibilidad | Orden de estados en `advance_order` |
| Un comprobante enviado no es una seña acreditada | Exige verificación y anotar dónde se vio |
| Seña a la mañana: suele llegar esa tarde. A la tarde: al día siguiente | `estimateDelivery`. Sin hora de corte cargada, no da fecha |
| La seña no es una venta | Se factura una sola vez, el total, al entregar |
| Las ofertas no son capital | `metrics` y `supply_now` |
| Una lista vencida no afirma disponibilidad | `offer_live`, también en la lectura pública |
| Importar no publica: el propietario aprueba | `apply_import`; lo dudoso sin revisar lo frena |
| Lista completa: lo ausente se retira. Lista parcial: no toca el resto | `apply_import` |
| Dos usados parecidos no se dan por la misma unidad | `match_import` los marca dudosos |
| Un cambio de costo no altera encargos ni ventas | El encargo guarda su propio costo |
| Costos, proveedores, reglas de precio y criterio: solo administrador | Permisos por fila |
| El puntaje orienta: no publica, no compra ni cambia precios | No tiene ningún camino para hacerlo |

**Pendientes de que las cargue el propietario** (vacías a propósito): hora de corte, días laborales, feriados, monto de seña, condiciones de cancelación y devolución, reglas de precio y margen mínimo.

## B. Declaradas, pendientes de confirmar

No están publicadas ni automatizadas. El detalle es interno: está en `BUSINESS_RULES_PENDIENTES.md`, que no se versiona porque este repositorio es público.

## C. Propuestas y supuestos míos para validar

| Supuesto | Valor actual | Dónde |
|---|---|---|
| Vigencia de una confirmación de stock | 72 horas | `INVENTORY_MAX_AGE_HOURS` |
| Con equipo para entregar, el asesor muestra opciones por encima del presupuesto | hasta 25% más, avisándolo | `domain/advisor.ts` `TRADE_IN_STRETCH` |
| Peso de cámara, batería, año y precio en el asesor | ver código | `domain/advisor.ts` |
| Un usado debe informar batería para publicarse | obligatorio | `inventoryRecordSchema` |
| El descuento por batería gastada usa el cambio con flex | una tabla | `domain/quote.ts` |
| Ganancia neta = bruta menos gastos cargados | sin impuestos ni sueldos no cargados | `domain/metrics.ts` |
| Duración, anticipación y alcance de los turnos | 30 min, 3 h, 14 días; apagado | panel |
| Si se mojó: apagarlo y no cargarlo | aviso en el formulario | `repair-form.tsx` |

La estrategia de contenidos de Instagram, el orden de publicaciones y la IA conversacional de LUZU_CONTEXT.md son propuestas y no afectan a esta fase.
