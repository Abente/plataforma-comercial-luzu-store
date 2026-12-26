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
- **Base:** 100 comprobaciones de permisos, turnos, ventas, canjes, anulaciones e indicadores.
- **E2E en modo producción:** nada ficticio visible, 404 en fichas inexistentes y `/admin`, robots, sitemap, cabeceras.

## Lighthouse
Móvil simulado, servidor local, build de demostración, 26/12/2026, dos corridas:

| Página | Rendimiento | Accesibilidad | LCP | CLS | TBT |
|---|---|---|---|---|---|
| `/` | 97 y 99 | 100 | 2,6 y 2,0 s | 0 | 50 ms |
| `/equipos` | 99 y 98 | 100 | 1,9 y 2,4 s | 0 | 50 a 100 ms |
| Ficha | 100 | 100 | 1,8 s | 0 | 40 a 50 ms |
| `/plan-canje` | 98 y 100 | 100 | 2,1 y 1,8 s | 0 | 60 a 110 ms |

- El LCP de la portada superó 2,5 s en una de las dos corridas: está al límite del objetivo. Volver a medir en el dominio real.
- SEO marca 66 a 69 solo porque la demostración bloquea la indexación a propósito.
- INP no se midió: requiere visitas reales.

## No cubierto
Conexiones reales con Supabase, n8n, Meta o Google. Muchos usuarios a la vez.
Safari y Firefox, lectores de pantalla reales, y el envío efectivo por WhatsApp o Instagram.
