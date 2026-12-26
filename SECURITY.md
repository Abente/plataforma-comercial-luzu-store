# Seguridad y privacidad

## Implementado
- **Permisos en la base:** RLS en todas las tablas y roles mínimos por consulta. Un error en una pantalla no alcanza para leer costos.
- **Panel:** sin registro público. Contraseñas con scrypt, sesión de 12 horas en cookie `httpOnly`, `secure` y `sameSite`. Bloqueo tras fallos repetidos y límite por origen. Cada página y cada acción vuelve a comprobar sesión y rol.
- **Formularios:** validación en servidor, límite de envíos por origen. La IP no se guarda: se usa una huella que cambia cada día.
- **Enlaces privados** de turno y reparación: 256 bits al azar, sin indexar, sin enviar la dirección a otros sitios, y sin nombre ni teléfono en la página.
- **Fotos:** se vuelven a codificar en el servidor, lo que elimina la ubicación y cualquier archivo disfrazado.
- **Integraciones:** firma HMAC en los dos sentidos. Del aviso de WhatsApp se usa el teléfono para asociar la conversación; el texto no se guarda.
- **CSV** solo para admin, sin IMEI ni proveedor, y con las fórmulas neutralizadas.
- CSP, HSTS, `nosniff`, sin iframes. React escapa los textos.
- Un test comprueba que los archivos del navegador no contengan datos internos ni ficticios.
- Los registros de error llevan el código, no los datos.

## Limitaciones conocidas
- La CSP admite scripts en línea: las páginas estáticas no pueden llevar un nonce por visita.
- El límite por origen confía en la cabecera de IP del hosting. En Vercel la pone la plataforma; en un servidor propio hay que configurarla en el proxy.
- No hay segundo factor ni recuperación de contraseña. Si alguien la olvida, un admin crea otro usuario y desactiva el anterior.
- Quien tenga un enlace privado puede abrirlo. Es a propósito: el cliente no se registra.
- No hubo una auditoría externa.

## Antes de usarlo con clientes
Contraseñas propias para cada persona, copias de seguridad activas en la base, plazos de retención y revisión legal de privacidad.
