# Despliegue

> No se publicó nada. Requiere autorización del responsable.

## Pasos en Vercel
1. Repositorio conectado al proyecto. Verificar el plan: el gratuito de Vercel es para uso no comercial.
2. Variables de producción: `APP_ENV=production`, `SITE_URL=https://dominio`, `INVENTORY_SOURCE=file`.
3. Variables de vista previa: `APP_ENV=preview`, `INVENTORY_SOURCE=demo`. No se indexa y muestra el aviso de demostración.
4. `npm run check` y `npm run test:e2e` en verde.
5. Desplegar y recorrer la lista de abajo en el dominio.

Con `INVENTORY_SOURCE=demo` en producción el build falla a propósito.

## Antes de abrir al público
- [ ] Datos de `content/business.json` confirmados y un mensaje de prueba recibido en WhatsApp.
- [ ] Logo e ícono oficiales.
- [ ] Inventario aprobado, con fotos reales.
- [ ] Privacidad y términos revisados: quitar el aviso de borrador y `robots: noindex`.
- [ ] Dominio comprado (candidato luzustore.com.ar, disponibilidad sin verificar).
- [ ] Mapa del sitio enviado a Search Console.

## Volver atrás
Promover el despliegue anterior desde Vercel. En la Fase 1 no hay base de datos que revertir.
