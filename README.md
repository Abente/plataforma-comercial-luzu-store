# Luzu Store

Plataforma comercial de Luzu Store: catálogo, plan canje, servicio técnico, agenda, asesor y comparador, con un panel privado de inventario, ventas, clientes, turnos y reparaciones. No es un ecommerce: informa, califica y deriva la conversación a WhatsApp o Instagram.

**Estado:** web pública y panel terminados en desarrollo, sin publicar. La base de producción no existe todavía. Ver [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Empezar
Requiere Node 22.

```bash
npm install
printf 'APP_ENV=development\nINVENTORY_SOURCE=demo\n' > .env.local   # equipos ficticios
npm run dev        # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run admin:crear` | crea el primer usuario del panel (necesita `DATABASE_URL`) |
| `npm run test:db` | pruebas de la base en un Postgres local |
| `npm run check` | lint, tipos, tests unitarios y build |
| `npm run build:demo` | arma en `dist-demo/` una demo navegable sin servidor, con equipos ficticios |
| `npm run test:e2e` | pruebas en navegador (móvil, tablet, escritorio y modo producción) |
| `npm run build && npm start` | versión de producción: usa `content/inventory.json`, sin datos ficticios |

## Cargar datos reales
Con base de datos, todo se carga en `/admin`. Sin base, en estos archivos:
- `content/business.json`: WhatsApp, dirección, localidad, horarios. Lo que está en `null` no se muestra.
- `content/inventory.json`: equipos. El formato está en `INTEGRATIONS.md`.
- `content/faqs.json` y `content/testimonials.json`.

Un archivo con formato inválido hace fallar los tests o descarta la fila con un aviso en el log.

## Documentos
[BUSINESS_RULES](BUSINESS_RULES.md) · [ARCHITECTURE](ARCHITECTURE.md) · [ROADMAP](ROADMAP.md) · [DATABASE_SCHEMA](DATABASE_SCHEMA.md) · [INTEGRATIONS](INTEGRATIONS.md) · [DEPLOYMENT](DEPLOYMENT.md) · [SECURITY](SECURITY.md) · [TESTING](TESTING.md) · [CHANGELOG](CHANGELOG.md)

Este repositorio es **público**. `LUZU_CONTEXT.md` y `BUSINESS_RULES_PENDIENTES.md` tienen información interna: existen solo en copias locales y `.gitignore` los excluye.
