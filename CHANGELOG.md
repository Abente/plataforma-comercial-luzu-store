# Cambios

## Sin publicar
- WhatsApp como canal principal, dirección con mapa y horarios visibles en toda la web. Los horarios públicos se editan en Configuración.
- Páginas más livianas: entre 21% y 42% menos de JavaScript. La validación del inventario ya no viaja al navegador.
- Listas de proveedores: «1.250» en una planilla son mil doscientos cincuenta, las notas con comas o comillas no desarman la tabla y los separadores mezclados quedan para revisar.
- Correcciones: canje que daba USD 0, aviso de margen mínimo de más, celulares sin código de área o con «+54 9 11 15», origen de los mensajes y ceros con signo.
- Pruebas de propiedades (`tests/unit/invariants.test.ts`): reglas demostradas por enumeración y búsqueda de contraejemplos.
- Comparador rehecho: dos equipos frente a frente que se cambian en el lugar, preguntas en palabras simples, se marca qué importa y dice cuál gana y por qué. Ya no hace falta pasar por el catálogo.
- Agendar: se elige un día y un turno de media hora (lunes a viernes de 10 a 18, sábados de 10 a 13, domingos cerrado) en lugar de «mañana o tarde».
- Plan canje: en lugar de calificar el estado a ojo, el cliente responde por rayas en la pantalla, golpes en los bordes y tapa trasera. El estado sale de la peor respuesta, se muestra en el momento y se aclara que el valor es estimado.
- Portada: los botones principales son «Equipos disponibles» (todo el catálogo) y «Plan canje»; en la sección de canje, «Cotizar mi iPhone» queda como aclaración del botón.
- Portada: los tres caminos van primero, los destacados se deslizan en el celular con lo de entrega inmediata adelante y no se repiten canje y reparación en largo.
- Catálogo: dos equipos por fila en el celular, tres filtros a la vista y el resto en «Más filtros».
- Comparador: entra completo en el celular, nombres fijos y «Solo diferencias».
- Pie e introducciones más cortos en el celular. El botón flotante se oculta donde ya hay contacto.
- Agendar ya no es un callejón: sin horarios publicados se arma un pedido de visita con días y horario preferidos.
- Búsqueda sin resultados: botón para pedir ese equipo con los filtros incluidos.
- El aviso de mensaje copiado no tapa el botón, se cierra y se va solo.
- Barra de comparar usable en el celular, «Compartir» con nombre accesible y portada sin salto al cargar.
- Servicio técnico acepta descripciones cortas.
- Inventario híbrido: la web distingue «Entrega inmediata» y «Disponible por encargo», con sus condiciones, filtros y orden.
- Panel: importador de listas de proveedores, ofertas, reglas de precio, oportunidades con motivos, «Mi criterio», encargos con seña y tablero de abastecimiento.
- Fotos reales de iPhone con licencia libre en lugar de ilustraciones, con página de créditos.
- Se quita la animación del iPhone desarmado.
- Demo navegable sin servidor (`tools/demo`), para mostrar el sitio antes de publicarlo.
- Panel privado: tareas del día, indicadores con comparación, inventario con costos y fotos, ventas con canje, gastos, clientes, turnos, reparaciones y configuración. Roles de administrador y vendedor.
- La web guarda solicitudes, estima canjes con tablas autorizadas y toma turnos cuando hay base conectada.
- Enlaces privados para seguir un turno o una reparación.
- Comparador, compartir ficha, filtros por presupuesto y uso, y equipo elegido que acompaña toda la visita.
- Portada: equipos antes, cita previa a la vista, un solo botón de contacto en el celular.
- Enlaces `/canje`, `/lista` y `/bateria` para Instagram. Medición propia sin cookies.
- Avisos firmados a n8n y aviso de conversación de WhatsApp, sin conectar.
- Base de datos con permisos por fila, auditoría y pruebas.

## 0.1.0 (26/12/2026)
- Fase 1: portada, catálogo con filtros, fichas, plan canje, servicio técnico, asesor, nosotros, preguntas, contacto y legales en borrador.
- Contacto contextualizado por WhatsApp, con Instagram como alternativa.
- SEO técnico, cabeceras de seguridad, pruebas unitarias y en navegador.
- Se incorpora LUZU_CONTEXT.md como documento maestro.
