# Plan maestro

## Fase 1: MVP comercial (terminada en desarrollo)
Criterios cumplidos: rutas públicas funcionando, producción sin datos ficticios, formularios que arman el mensaje completo, pruebas en verde en tres tamaños de pantalla. Para publicar faltan los datos listados en PROJECT_STATUS.md.

## Fase 2: infraestructura operativa (terminada en desarrollo; falta la base real)
1. Supabase: migraciones y RLS según DATABASE_SCHEMA.md, probadas con usuarios de cada rol.
2. Guardar solicitudes antes de derivar al chat, con límite de envíos y control de spam.
3. Panel: acceso sin registro público, roles, inventario, fotos, solicitudes, clientes, contenido, auditoría y CSV.

**Aceptación:** un anónimo no lee tablas internas; un vendedor no ve costos; cada cambio de precio o estado queda auditado; una venta desaparece de la web en menos de 5 minutos.

## Fase 3: automatización
Hecho en desarrollo: motor de cotización con tablas aprobadas, avisos firmados a n8n, aviso de mensaje entrante de WhatsApp.
Falta: conectarlos a cuentas reales, sincronizar con Google Calendar, Google Sheets de solo lectura si todavía hace falta, GA4 y Meta con consentimiento.

**Aceptación:** una sincronización fallida no publica equipos vencidos; ninguna cotización sale sin tabla vigente; un clic nunca se registra como venta.

### Abastecimiento por listas
Hecho en desarrollo: importador de texto, TXT, CSV y XLSX, estrellas, revisión, vigencia, deshacer, precios por reglas, oportunidades por reglas, criterio explicado, encargos con seña y tablero.
Falta (tercera prioridad): PDF y capturas con OCR, modelo de recomendación entrenado, canales de mensajería, automatización avanzada.

## Fase 4: inteligencia comercial
Asesoramiento con modelo de lenguaje, clasificación, seguimientos con consentimiento y baja. Incluye la auditoría histórica del anexo de LUZU_CONTEXT.md, que requiere una exportación autorizada de conversaciones.

## Fase 5: producción
Auditoría de seguridad, revisión legal, dominio, monitoreo y verificación de integraciones reales.
