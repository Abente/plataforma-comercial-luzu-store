# Arquitectura

```
content/*.json ─┐
demo (no prod) ─┼─> repositories ──> services ──> páginas y server actions ──> navegador
Supabase (F2) ──┘    valida filas     filtra lo       (solo PublicProduct)
Sheets (F3)                           publicable
                          domain/ = reglas puras usadas por todas las capas
```

- **domain**: modelos de iPhone, publicación, filtros, asesor, esquemas de formularios. Sin red ni framework.
- **repositories**: una fuente activa por entorno (`INVENTORY_SOURCE`). Sumar otra es agregar una entrada en `SOURCES`.
- **services**: `getPublicProducts()` es la única salida del inventario. Las acciones validan de nuevo en el servidor.

## Separación para la IA (Fase 4)
| Capa | Hoy |
|---|---|
| Conocimiento permanente | `domain/iphone-models.ts`, FAQ |
| Información dinámica | inventario, vía `services/catalog` |
| Datos personales | no se guardan; Fase 2 en tablas con RLS |
| Reglas autorizadas | BUSINESS_RULES.md, `domain/` |
| Decisión humana | cotizaciones, excepciones, cierre |

El asesor ya devuelve equipos, motivos, ventajas y límites estructurados. Un modelo de lenguaje podrá redactar sobre ese resultado, nunca elegir ni alterar precios.

## Decisiones

| Decisión | Motivo |
|---|---|
| Sin Cache Components de Next 16; ISR de 5 min con tope de 10 | Una ficha vendida debe responder 404 real, y no puede servirse una copia vieja tras horas sin visitas |
| Sin Framer Motion | Las demás animaciones son CSS; menos JavaScript en móvil |
| Sin shadcn/ui por ahora | `<dialog>`, `<details>` y radios nativos cubren la Fase 1. Reevaluar para el panel |
| Filtros en la URL | Se comparten, sobreviven a la recarga y funcionan sin JavaScript |
| Filtro "Disponibilidad" omitido | El catálogo solo contiene disponibles: el filtro tendría una sola opción |
| Fotos de clientes por el chat | No hay almacenamiento privado hasta la Fase 2; subirlas antes sería inseguro |
| Teléfono y @usuario no se piden | La conversación ya llega desde la cuenta del cliente. Se incorporan con el CRM |
| Asesor adelantado de la Fase 3 | La portada lo necesita y son reglas simples sobre el inventario |
| Instagram si no hay WhatsApp | El número está pendiente. Instagram no admite texto precargado: se copia al portapapeles |
| `/admin` responde 404 | Un panel sin autenticación sería peor que ninguno. Fase 2 |
| Imágenes propias en 3D | No hay fotos autorizadas. Teléfonos genéricos, sin logo. Fuente en `tools/render/` |
| Desarme: secuencia de 100 cuadros en canvas, no GLB con Three.js | Luz, sombras y reflejos ya calculados, sin WebGL ni 3D en tiempo real en celulares modestos. Dos encuadres: apaisado y vertical |
| Desarme: `position: sticky` y ScrollTrigger solo para el progreso | El alto está reservado por CSS: sin saltos de layout ni scroll intervenido. GSAP se descarga recién cerca de la sección |
| Desarme: solo se descomprimen los cuadros cercanos | Los 100 descomprimidos ocuparían unos 500 MB de memoria |
| Tipografía Host Grotesk local (licencia OFL) | Sin pedidos a terceros |
