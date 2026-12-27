# Esquema de base de datos

> **La base de producción no existe todavía.** Las migraciones de `supabase/migrations/` están probadas en un Postgres local descartable (`npm run test:db`) y con la web real encima (`npm run test:e2e`). La migración manda sobre este resumen.

| Tablas | Contenido | Quién accede |
|---|---|---|
| `products` | Datos publicables, `origin` (propio, permuta, proveedor), estado, confirmación | Público: solo publicados, disponibles y vigentes, sin `origin`. Vendedor: lectura y estado. Admin: todo |
| `product_internal`, `unit_costs` | Costo, fecha de compra, proveedor, IMEI, notas; gastos de cada unidad | Solo admin |
| `product_photos` | Fotos reales por unidad | Público: las de equipos visibles |
| `leads`, `interactions`, `consents` | Clientes, @usuario, origen, seguimiento; conversación; permisos | Admin y vendedor |
| `requests` | Canjes y consultas técnicas, con su cotización | Admin y vendedor. La web solo inserta, por función |
| `appointments`, `availability`, `blocked_days` | Agenda | Admin y vendedor; horarios, solo admin |
| `trade_values`, `trade_deductions` | Tablas de toma, con vencimiento | Solo admin. La web recibe el total |
| `repair_prices`, `repair_orders`, `repair_history` | Lista interna, órdenes y su avance | Admin y vendedor. El cliente ve su orden por token |
| `repair_internal` | Costo de cada reparación | Solo admin |
| `sales` | Ventas con comprobante, canje recibido, anulación | Admin y vendedor |
| `sale_internal`, `expenses` | Gastos de cada venta y del negocio | Solo admin |
| `events` | Clics de contacto, anónimos | Admin y vendedor |
| `business_settings`, `faqs`, `testimonials` | Configuración y contenido | El público ve los datos de contacto; edita admin |
| `profiles`, `audit_log` | Usuarios y auditoría | Admin |
| esquema `private` | Contraseñas, sesiones, límites de envío, cola de avisos | Solo por funciones |

Abastecimiento (`20261227100000_abastecimiento.sql`):

| Tabla | Qué guarda | Quién la ve |
|---|---|---|
| `suppliers`, `supplier_imports`, `import_items` | Proveedores con su perfil de lectura, listas originales y filas interpretadas | Solo admin |
| `supplier_offers`, `offer_costs` | Ofertas con vigencia e historial de costos | Solo admin |
| `price_rules`, `supply_settings`, `buying_criteria`, `supply_decisions` | Reglas de precio, pesos, criterio explicado y decisiones | Solo admin |
| `orders`, `order_history` | Encargos, seña, saldo y pasos | Equipo; se escriben solo por función |
| `order_internal` | Proveedor y costo del encargo | Solo admin |

`products.origin` suma `encargo` (traído para un cliente, nunca publicable). `products.delivery` se calcula y es lo único que ve el público.

## Garantías que da la base, no la web
- Un turno no se superpone con otro pendiente o confirmado.
- Una venta exige equipo sin vender y comprobante. `vendido` y `venta-confirmada` no se pueden poner a mano.
- La venta con canje crea la unidad recibida con su valor de toma como costo, en la misma operación. Anularla la da de baja; si ya se revendió, no deja anular.
- La dirección y los horarios son públicos; las reglas de canje y de abastecimiento, no.
- Una cotización definitiva exige quién y cuándo revisó el equipo.
- Costos, precios, estados y configuración quedan en `audit_log`. IMEI y contraseñas no se copian ahí.

## Pendiente
Plazos de retención, a definir con asesoría legal. La eliminación a pedido del cliente ya está (`erase_lead`).
