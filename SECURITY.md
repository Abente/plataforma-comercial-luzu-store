# Seguridad y privacidad

## Implementado
- Validación en servidor de todos los formularios.
- Inventario estricto: una fila con campos internos se rechaza. Un test comprueba que los archivos del navegador no contengan proveedores ni datos ficticios.
- CSP, HSTS, `nosniff`, sin iframes, permisos de cámara, micrófono y ubicación desactivados.
- Textos escapados por React; JSON-LD escapa `<`.
- No se guardan datos personales en el servidor. El borrador del formulario vive en `sessionStorage`: se borra al terminar o al cerrar la pestaña.
- Sin secretos ni documentos internos en el repositorio, que es público.

## Limitaciones conocidas
- La CSP admite scripts en línea: las páginas son estáticas y no pueden llevar un nonce por visita.
- Las acciones del servidor no tienen límite de envíos. No guardan ni envían nada, así que el riesgo es bajo; es requisito de la Fase 2.

## Obligatorio en la Fase 2
RLS probada por rol, límite de envíos, control de spam, validación de tipo y tamaño de imágenes, bucket privado con URL firmada, auditoría, retención y eliminación de datos, y `/admin` sin registro público.
