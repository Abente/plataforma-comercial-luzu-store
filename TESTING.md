# Pruebas

```bash
npm test            # unitarias
npm run test:db     # migraciones y permisos en un Postgres local descartable (necesita Postgres instalado)
npm run test:e2e    # compila tres variantes y las prueba en Chromium (necesita Postgres)
npx playwright test --project=panel   # solo una: levanta únicamente su servidor
```

- **Unitarias:** publicación y vencimiento de stock, rechazo de datos internos, duplicados, filtros, asesor, reglas condicionales de formularios, mensajes, enlaces y bloqueo de demo en producción.
- **E2E con demo** (412, 820 y 1440 px): todas las páginas públicas con axe (WCAG 2.2 AA), sin desborde, errores de consola ni violaciones de CSP; catálogo, filtros, los tres formularios, corte de conexión, contacto y teclado.
- **E2E del panel** (celular, base real descartable): un día completo. Cargar un equipo con foto y costos, publicarlo, cotizar un canje, pedir y confirmar un turno, vender con canje, verificar ganancia y capital, seguir una reparación. Además permisos del vendedor, enlaces privados, firmas de las integraciones y accesibilidad de todas las pantallas.
- **Base:** 152 comprobaciones de permisos, turnos, ventas, canjes, anulaciones, indicadores, listas, ofertas y encargos.
- **E2E en modo producción:** nada ficticio visible, 404 en fichas inexistentes y `/admin`, robots, sitemap, cabeceras.

Última corrida completa, 27/12/2026: 71 unitarias, 152 de base y 132 en navegador, todas en verde.

## Lighthouse
Móvil simulado, servidor local, build de demostración, 26/12/2026:

| Página | Rendimiento | Accesibilidad | LCP | CLS | TBT |
|---|---|---|---|---|---|
| `/` (tres corridas) | 94, 95 y 95 | 100 | 2,8, 2,5 y 2,9 s | 0 | 90 a 180 ms |
| `/equipos` | 98 | 100 | 2,3 s | 0 | 90 ms |
| `/plan-canje` | 95 | 100 | 2,7 s | 0 | 110 ms |

- **El LCP de `/` y `/plan-canje` no cumple el objetivo de 2,5 s.** Antes de esta etapa la portada daba 2,0 a 2,6 s. Volver a medir en el hosting real y, si se confirma, reducir el JavaScript inicial.
- SEO marca 66 a 69 solo porque la demostración bloquea la indexación a propósito.
- INP no se midió: requiere visitas reales.

## No cubierto
Conexiones reales con Supabase, n8n, Meta o Google. Muchos usuarios a la vez.
Safari y Firefox, lectores de pantalla reales, y el envío efectivo por WhatsApp o Instagram.
