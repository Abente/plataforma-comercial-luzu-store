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
| Todo canje queda "pendiente de evaluación" y lo cotiza una persona | `services/actions.ts` |
| La cotización definitiva exige revisión física | `domain/quote.ts` |
| Una falla no se traduce sola en una reparación ni en un precio | `/servicio-tecnico` |
| La garantía se informa por equipo; si falta, se dice que se confirma | ficha |
| Sin testimonios con fuente y consentimiento, la sección no existe | `testimonialsSchema` |
| Clic, consulta y visita no son ventas | criterio para Fases 2 y 3 |

## B. Declaradas, pendientes de confirmar

No están publicadas ni automatizadas. El detalle es interno: está en `BUSINESS_RULES_PENDIENTES.md`, que no se versiona porque este repositorio es público.

## C. Propuestas y supuestos míos para validar

| Supuesto | Valor actual | Dónde |
|---|---|---|
| Vigencia de una confirmación de stock | 72 horas | `INVENTORY_MAX_AGE_HOURS` |
| Con equipo para entregar, el asesor muestra opciones por encima del presupuesto | hasta 25% más, avisándolo | `domain/advisor.ts` `TRADE_IN_STRETCH` |
| Peso de cámara, batería, año y precio en el asesor | ver código | `domain/advisor.ts` |
| Un usado debe informar batería para publicarse | obligatorio | `inventoryRecordSchema` |
| Si se mojó: apagarlo y no cargarlo | aviso en el formulario | `repair-form.tsx` |

La estrategia de contenidos de Instagram, el orden de publicaciones y la IA conversacional de LUZU_CONTEXT.md son propuestas y no afectan a esta fase.
