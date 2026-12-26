# Pruebas

```bash
npm test            # unitarias
npm run test:db     # migraciones y permisos en un Postgres local descartable (necesita Postgres instalado)
npm run test:e2e    # compila dos variantes y las prueba en Chromium
```

- **Unitarias:** publicación y vencimiento de stock, rechazo de datos internos, duplicados, filtros, asesor, reglas condicionales de formularios, mensajes, enlaces y bloqueo de demo en producción.
- **E2E con demo** (412, 820 y 1440 px): las 11 páginas con axe (WCAG 2.2 AA), sin desborde, errores de consola ni violaciones de CSP; catálogo, filtros, los tres formularios, corte de conexión, contacto y teclado.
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
Safari y Firefox, lectores de pantalla reales, y el envío efectivo por WhatsApp o Instagram.
