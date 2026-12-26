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
| Si falta un descuento, el equipo fue reparado o el cliente no sabe un dato, no se estima: lo evalúa una persona | `domain/quote.ts` |
| La dirección se muestra solo con el turno confirmado | `appointment_by_token` |
| Un turno no reserva el equipo | agenda y panel |
| Una venta exige comprobante y pago acreditado | `register_sale` |
| Lo de proveedores no es capital propio | `metrics` |
| No se repara sin presupuesto aprobado; en baterías hay que indicar con o sin flex | `updateRepair` |
| La cotización definitiva exige revisión física | `domain/quote.ts` |
| Una falla no se traduce sola en una reparación ni en un precio | `/servicio-tecnico` |
| La garantía se informa por equipo; si falta, se dice que se confirma | ficha |
| Sin testimonios con fuente y consentimiento, la sección no existe | `testimonialsSchema` |
| Clic, conversación, visita y venta se cuentan por separado | panel |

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
