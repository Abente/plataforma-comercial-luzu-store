# Despliegue

> No se publicó nada. Requiere autorización del responsable.

## Pasos en Vercel
1. Repositorio conectado al proyecto. Verificar el plan: el gratuito de Vercel es para uso no comercial.
2. Variables de producción: `APP_ENV=production`, `SITE_URL=https://dominio`, `INVENTORY_SOURCE=file`. Con base: `INVENTORY_SOURCE=database`, `DATABASE_URL` y `APP_SECRET`.
3. Variables de vista previa: `APP_ENV=preview`, `INVENTORY_SOURCE=demo`. No se indexa y muestra el aviso de demostración.
4. `npm run check` y `npm run test:e2e` en verde.
5. Desplegar y recorrer la lista de abajo en el dominio.

Con `INVENTORY_SOURCE=demo` en producción el build falla a propósito.

## Base de datos
1. Crear un Postgres 15 o superior. En Supabase, usar la conexión del pooler en modo transacción.
2. Aplicar en orden los archivos de `supabase/migrations/`.
3. `DATABASE_URL=… npm run admin:crear -- correo "Nombre"`.
4. Entrar en `/admin`, cambiar lo que haga falta en Configuración y cargar horarios antes de activar turnos.
5. Opcional: cron para `/api/tareas/avisos` (ver INTEGRATIONS.md).

## Antes de abrir al público
- [ ] Datos del negocio confirmados (en el panel, o en `content/business.json` si no hay base) y un mensaje de prueba recibido en WhatsApp.
- [ ] Logo e ícono oficiales.
- [ ] Inventario aprobado, con fotos reales.
- [ ] Privacidad y términos revisados: quitar el aviso de borrador y `robots: noindex`.
- [ ] Dominio comprado (candidato luzustore.com.ar, disponibilidad sin verificar).
- [ ] Mapa del sitio enviado a Search Console.

## Volver atrás
Promover el despliegue anterior desde Vercel. Las migraciones no tienen reversión automática: hacer una copia de la base antes de aplicar una nueva.
