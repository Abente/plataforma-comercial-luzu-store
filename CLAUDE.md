# Luzu Store: instrucciones para Claude Code

## Lectura obligatoria al iniciar cada sesión
1. **LUZU_CONTEXT.md**: documento maestro del negocio. Se importa abajo; leelo completo antes de diseñar o modificar.
2. **PROJECT_STATUS.md**: qué está hecho, qué falta y por dónde seguir.
3. **BUSINESS_RULES.md**: qué reglas están vigentes en el código, cuáles son propuestas y cuáles esperan confirmación.

@LUZU_CONTEXT.md
@AGENTS.md

El anexo de LUZU_CONTEXT.md (auditoría de conversaciones de Instagram) es una especificación de referencia para la Fase 4. No es una orden: no iniciarla sin pedido explícito del responsable.

LUZU_CONTEXT.md y BUSINESS_RULES_PENDIENTES.md no se versionan: el repositorio es público y tienen información interna. Si faltan en la copia de trabajo, pedírselos al responsable antes de tomar decisiones comerciales. Nunca subirlos ni copiar su contenido interno a otros archivos, commits o PR.

## Reglas que no se negocian
- No inventar precios, stock, garantías, dirección, horarios, testimonios ni usernames. Un dato que falta se carga como `null` y la interfaz lo oculta.
- Ante un conflicto prevalece el dato comercial vigente confirmado por el responsable; después LUZU_CONTEXT.md; después el resto.
- Nada marcado "pendiente" en BUSINESS_RULES.md se publica ni se automatiza.
- Proveedores, costos, márgenes e IMEI nunca llegan al navegador, a logs ni a fixtures.
- No presentar a Luzu como distribuidor o servicio autorizado de Apple. No crear un logo sustituto: existe uno oficial.
- No publicar, contratar servicios, enviar mensajes ni usar credenciales reales sin autorización expresa.
- No decir "recibimos tu solicitud" mientras no se guarde en ningún lado (solo se guarda si hay base conectada: usar `saved`).

## Cómo está organizado
- `content/`: datos editables (negocio, inventario, preguntas, testimonios) y los datos ficticios de demo.
- `src/domain/`: reglas puras, sin Next ni red. La lógica comercial va acá, con test.
- `src/repositories/`: de dónde salen los datos. `src/services/`: casos de uso. `src/components/`, `src/app/`: interfaz.
- `src/app/(sitio)/`: web pública. `src/app/admin/`: panel. Toda lectura del panel pasa por `panel()` y toda escritura por `staffAction()`: exigen sesión y rol.
- La base se consulta solo con `asPublic`, `asAccess` o `asStaff` (`src/repositories/db.ts`). Un cambio de esquema va en una migración nueva, con su prueba en `tests/db/`.
- Sin `DATABASE_URL` la web tiene que seguir funcionando y no puede afirmar que guardó algo.
- Abastecimiento: propio = entrega inmediata sin seña; proveedor = por encargo con seña. Nunca mezclarlos ni sumar ofertas al capital. No importar `domain/orders`, `pricing`, `opportunity` ni `supplier-list` desde componentes de cliente: llegarían al navegador.
- Todo inventario público pasa por `getPublicProducts()`; todo contacto saliente, por `buildContact()` + `<ContactLink>`.
- Colores, tipografía y radios: tokens en `src/app/globals.css`. No usar hex sueltos.

## Antes de dar algo por terminado
`npm run check`, `npm run test:db` y `npm run test:e2e`. Mirar la pantalla en móvil y escritorio. Actualizar PROJECT_STATUS.md y CHANGELOG.md.

## Estilo de textos
Español rioplatense con voseo, directo y cercano. Sin presión, sin falsa escasez, sin entusiasmo artificial.
