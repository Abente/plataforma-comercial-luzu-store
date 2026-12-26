# Esquema de base de datos

> **La base real no existe todavía y la web no usa nada de esto.** Hoy los datos viven en `content/`.
>
> `supabase/migrations/` tiene una primera migración, probada solo en un Postgres local que imita los permisos de Supabase (`npm run test:db`). Donde difiera de la tabla de abajo, manda la migración: canjes y reparaciones comparten la tabla `requests`, las fotos de producto van en `products.photos`, y `request_photos` y `price_rules` no están hechas.

| Tabla | Contenido | Acceso |
|---|---|---|
| `products` | Campos de `inventoryRecordSchema` | Anónimo: solo publicados, disponibles y vigentes. Vendedor: lectura y estado. Admin: todo |
| `product_internal` | `product_id`, costo, proveedor, IMEI, notas | Solo admin. Tabla aparte para que ningún `select *` público pueda filtrarlos |
| `product_photos` | `product_id`, ruta, texto alternativo, orden | Como `products` |
| `leads` | nombre, `instagram_username`, teléfono, origen, producto, presupuesto, intención, canje, estado, prioridad, próximo seguimiento, resultado, observaciones, fechas | Admin y vendedor |
| `consents` | `lead_id`, tipo (recordatorio, seguimiento, baja), fecha, evidencia | Admin y vendedor. Solo se agregan filas |
| `trade_in_requests` | `lead_id`, referencia, respuestas, estado de cotización, importe, evaluador | Admin y vendedor |
| `repair_requests` | `lead_id`, referencia, respuestas, estado | Admin y vendedor |
| `request_photos` | solicitud, ruta en bucket privado, vencimiento | Solo URL firmada |
| `price_rules` | tipo (permuta, reparación), modelo, variante, importe, vigencia, aprobado por | Admin. El cotizador ignora lo vencido |
| `faqs`, `testimonials`, `business_settings` | Equivalen a los JSON de `content/` | Lectura pública, escritura admin |
| `profiles` | usuario, rol (`admin`, `vendedor`) | Alta solo por admin |
| `audit_log` | quién, qué, antes, después, cuándo | Lectura admin. Sin edición ni borrado |
| `sync_runs` | fuente, inicio, fin, filas aceptadas y rechazadas, error | Admin |

- RLS activa en todas. Borrado lógico con `deleted_at` en productos.
- Estados de un cliente: nuevo, pendiente de respuesta, en asesoramiento, cotizado, interesado, visita coordinada, seguimiento pendiente, venta confirmada, venta perdida, sin resultado conocido, postventa.
- La clasificación de la auditoría histórica (venta probable, visita concretada, etc.) es otra taxonomía: va en su propia tabla en la Fase 4.
- Todo listado de clientes muestra el @usuario; si falta, "no disponible".
- Retención: definir plazos con asesoría legal antes de guardar datos personales.
