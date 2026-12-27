# Estado del proyecto

**Último estado verificado: 27/12/2026**, rama `claude/plataforma-comercial`. Sin publicar. Resultados de las pruebas en TESTING.md.

## Auditoría de funcionalidades

"Antes" es el estado al empezar esta etapa. "Con base" significa que funciona y está probado contra un Postgres real de prueba, pero **la base de producción todavía no existe**.

| Funcionalidad | Antes | Ahora |
|---|---|---|
| Portada, fichas, asesor, preguntas, contacto | Funcional | Funcional; equipos más arriba y cita previa a la vista |
| Catálogo y filtros | Funcional | Funcional, con presupuesto, uso, valor de toma y dinero disponible |
| Compartir fichas, comparador, enlaces cortos de Instagram | Pendiente | Funcional |
| Equipo elegido que acompaña la visita | Parcial (solo canje) | Funcional en canje, agenda, asesor y mensajes |
| Mensajes de WhatsApp | Parcial | Parcial: **falta el número**. Mientras tanto, Instagram |
| Guardar canjes y consultas técnicas | Simulada: armaba el mensaje y lo aclaraba | Con base. Sin base, sigue armando el mensaje |
| Cotización preliminar | Pendiente | Con base. **Apagada hasta cargar tablas autorizadas** |
| Agenda con confirmación | Pendiente | Con base. **Apagada hasta cargar horarios**: mientras tanto arma un pedido de visita por mensaje, que no reserva |
| Panel, roles y auditoría | Pendiente | Con base |
| Indicadores, ventas, costos y rentabilidad | Pendiente | Con base |
| Clientes, seguimientos y permisos | Pendiente | Con base |
| Reparaciones con enlace privado | Pendiente | Con base |
| Fotos reales por unidad | Pendiente | Con base: se suben desde el panel. Faltan las fotos |
| Stock propio y ofertas de proveedor separados; entrega inmediata o por encargo | Pendiente | Web funcional; administrarlo, con base |
| Importador de listas (texto, TXT, CSV, XLSX), estrellas, revisión, vigencia y deshacer | Pendiente | Con base |
| Precios por reglas | Pendiente | Con base. **Sin reglas cargadas no sugiere precio** |
| Oportunidades con puntaje explicado y «Mi criterio» | Pendiente | Con base. Son reglas, no un modelo entrenado |
| Encargos con seña | Pendiente | Con base. **Sin hora de corte no estima fecha** |
| Listas en PDF o captura | Pendiente | **Pendiente** |
| Avisos a n8n | Pendiente | Requiere integración externa: código listo, nunca conectado |
| WhatsApp Business Platform | Pendiente | Requiere integración externa: recibe avisos, no envía mensajes |
| Google Calendar | Pendiente | Requiere integración externa: hoy, archivo `.ics` para el cliente |
| Editar preguntas y testimonios desde el panel | Pendiente | **Pendiente**: se editan en `content/` |
| Google Sheets, GA4, Meta, modelo de lenguaje | Pendiente | **Pendiente** |
| Avisos automáticos al cliente | Pendiente | **Pendiente**: el equipo copia el enlace y lo manda |

## Bloquea la publicación (depende del responsable)
1. Dónde vive la base: Supabase (recomendado) o Base44, como Barbanaza.
2. Número de WhatsApp.
3. Logo oficial. Hoy se muestra el nombre en texto y un ícono verde liso.
4. Inventario aprobado con precios, garantía y fotos.
5. Dirección, horarios y si se publica San Justo.
6. Tablas de canje y lista de reparaciones, para activar la cotización.
7. Revisión legal de privacidad y términos.
8. Dominio y cuenta de hosting (paga).
9. Para los encargos: hora de corte, días laborales, monto de seña, cancelaciones, reglas de precio y margen mínimo.

También a confirmar: las reglas C de BUSINESS_RULES.md y las de BUSINESS_RULES_PENDIENTES.md, y el enlace linktr.ee/luzustore, que no se pudo abrir desde el entorno de desarrollo.

## Contraste entre el prompt maestro y LUZU_CONTEXT.md
| Tema | Resolución |
|---|---|
| El contexto prioriza una landing funcional, no todas las fases | Se cerró la Fase 1 antes de abrir la 2 |
| San Justo solo si se confirma | Se publica "Zona Oeste, Buenos Aires". Al cargar `locality`, cambia en títulos y datos estructurados |
| Hay logo oficial | Se quitó el ícono provisorio con letra |
| Asesor: Fase 3 en ambos | Se adelantó la versión por reglas |

## Demo
`npm run build:demo` empaqueta las páginas reales para verlas sin hosting. Equipos y precios ficticios, avisado en pantalla. Incluye el comparador; no incluye el panel ni guarda nada, porque no tiene servidor.

Las fotos son de referencia, con licencia libre (`content/photo-credits.json`). Reemplazarlas por fotos propias del negocio cuando existan: es la mejor opción y evita citar autores.

## Datos a verificar
Las capacidades por modelo en `domain/iphone-models.ts` se cargaron por conocimiento general; solo las de iPhone 17 Pro, 17 Pro Max, Air y 18 Pro se contrastaron con resultados de búsqueda. Revisar contra support.apple.com.

## Próximos pasos
1. Definir la plataforma de la base, crearla y aplicar las migraciones (DEPLOYMENT.md).
2. Crear el usuario administrador y cargar configuración, stock y fotos.
3. Vista previa con autorización, prueba con el responsable y publicación.
4. Conectar n8n y WhatsApp Business. Editar preguntas y testimonios en el panel.
