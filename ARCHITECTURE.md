# Arquitectura

```
content/*.json ─┐
demo (no prod) ─┼─> repositories ──> services ──> sitio público ──> navegador
Postgres ───────┤    valida filas     filtra lo       (solo PublicProduct)
                │                     publicable
                └─> repositories/panel ──> services/panel ──> /admin (con sesión y rol)
                          domain/ = reglas puras usadas por todas las capas
```

- **domain**: modelos, publicación, filtros, asesor, comparador, cotización, indicadores, fechas, formularios. Sin red ni framework.
- **repositories**: `db.ts` es la única conexión. Cada consulta corre en una transacción con un rol mínimo: `luzu_publico`, `luzu_equipo` o `luzu_acceso`.
- **services**: `getPublicProducts()` es la única salida del inventario hacia la web. `panel()` y `staffAction()` son las únicas entradas al panel: exigen sesión y rol.
- **app**: `(sitio)/` es la web; `admin/` el panel; `api/` la medición y las integraciones.

Sin `DATABASE_URL` la web funciona igual que en la Fase 1: arma mensajes, no guarda nada y lo dice. `/admin` no existe.

## Continuidad de la visita
`components/commerce/visit.ts` recuerda en `sessionStorage` el equipo elegido, los que se comparan, los datos de contacto ya escritos y la campaña. Se borra al cerrar la pestaña. El equipo se vuelve a validar contra el catálogo: si se vendió, deja de aparecer.

## Contabilidad de una unidad
Costo final = costo o valor de toma + reparaciones + acondicionamiento + gastos. El canje entra como parte del precio de la venta y como costo del equipo recibido; no se resta de la ganancia. Lo de proveedores no suma capital. Los indicadores se calculan en la función `metrics()` de la base.

## Separación para la IA (Fase 4)
| Capa | Hoy |
|---|---|
| Conocimiento permanente | `domain/iphone-models.ts`, FAQ |
| Información dinámica | inventario, vía `services/catalog` |
| Datos personales | `leads`, `requests`, `appointments`, con permisos por fila |
| Reglas autorizadas | BUSINESS_RULES.md, `domain/`, tablas de canje y reparación del panel |
| Decisión humana | cotizaciones, excepciones, cierre |

El asesor ya devuelve equipos, motivos, ventajas y límites estructurados. Un modelo de lenguaje podrá redactar sobre ese resultado, nunca elegir ni alterar precios.

## Decisiones

| Decisión | Motivo |
|---|---|
| Sin Cache Components de Next 16; ISR de 5 min con tope de 10 | Una ficha vendida debe responder 404 real, y no puede servirse una copia vieja tras horas sin visitas |
| Sin Framer Motion | Las demás animaciones son CSS; menos JavaScript en móvil |
| Sin shadcn/ui | Los controles nativos alcanzan, también en el panel, y abren el selector propio del celular |
| Filtros en la URL | Se comparten, sobreviven a la recarga y funcionan sin JavaScript |
| Filtro "Disponibilidad" omitido | El catálogo solo contiene disponibles: el filtro tendría una sola opción |
| Fotos de clientes por el chat | No hay almacenamiento privado para ellas todavía |
| Teléfono y @usuario se piden solo si hay base, y son opcionales | Sin guardar la solicitud no sirven: la conversación llega desde la cuenta del cliente |
| Asesor adelantado de la Fase 3 | La portada lo necesita y son reglas simples sobre el inventario |
| Instagram si no hay WhatsApp | WhatsApp es el canal principal. Si se borra el número, Instagram no admite texto precargado: se copia al portapapeles |
| Postgres común, sin SDK de Supabase | Sirve en Supabase o en cualquier otro Postgres. El navegador nunca habla con la base |
| Sesión propia: scrypt y token opaco en cookie `httpOnly` | Dos o tres usuarios sin registro público. No depende del proveedor de la base |
| Fotos de producto en la base, WebP de hasta 1400 px | Son pocas y livianas; evita otro servicio. Pasarlas a un almacenamiento si superan unos cientos |
| Turnos sin superposición garantizados por la base | Una restricción de exclusión no tiene carreras; un control en código, sí |
| Avisos por cola (`outbox`) | Si n8n está caído no se pierde nada ni se frena al cliente |
| Fotos reales con licencia libre | Pedido del propietario. Autor, fuente y licencia en `content/photo-credits.json` y `/creditos`. No se usan imágenes del sitio de Apple. Son de referencia: nunca se cargan como foto de una unidad en venta |
| Tipografía Host Grotesk local (licencia OFL) | Sin pedidos a terceros |

## Abastecimiento
Seis cosas distintas: **modelo** (`iphone-models.ts`), **unidad física** y **publicación** (`products`), **oferta de proveedor** (`supplier_offers`), **encargo** (`orders`) y **venta** (`sales`). Una publicación apunta a una unidad propia o a una oferta vigente.

Recorrido de una lista: `supplier-list.ts` la lee por reglas y marca confianza y faltantes → `pricing.ts` sugiere precio → `match_import` compara con lo anterior → `opportunity.ts` puntúa → el propietario revisa → `apply_import` aplica todo junto, con copia para deshacer.

- El contenido de una lista es dato no confiable: se lee con reglas, nunca se ejecuta ni se le pasa a un modelo.
- **Mi criterio** (`buying_criteria`): el propietario explica por qué algo es buena oferta. Con condiciones, suma al puntaje. Sin condiciones queda guardado para el futuro asistente y el panel lo dice.
- Preferencia y demanda van separadas: `supply_decisions` guarda lo que eligió; `supply_results`, lo que pasó. Lo no publicado no cuenta como falta de demanda.
- No hay un modelo entrenado. Hacen falta decisiones y ventas reales, y probarlo sobre un período que no haya visto.
