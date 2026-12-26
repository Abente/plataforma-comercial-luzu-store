# Estado del proyecto

**Último estado verificado: 26/12/2026.** Lint, tipos, 30 pruebas unitarias, 61 en navegador y build en verde. Sin publicar.

## Completado (Fase 1)
Portada, catálogo con filtros, fichas, plan canje, servicio técnico, asesor, preguntas, nosotros, contacto, legales (borrador), contacto contextualizado, SEO técnico y diseño adaptable.

## Límites actuales
- **Las solicitudes no se guardan.** Existen cuando el cliente envía el mensaje, y la web se lo dice.
- El catálogo de producción está vacío y se administra editando un archivo.
- No hay panel, CRM, cotizador, medición ni integraciones.

## Bloquea la publicación (depende del responsable)
1. Número de WhatsApp.
2. Logo oficial. Hoy se muestra el nombre en texto y un ícono verde liso.
3. Inventario aprobado con precios, garantía y fotos.
4. Dirección u horarios, o la decisión de no publicarlos.
5. Revisión legal de privacidad y términos.
6. Dominio y cuenta de hosting.

También a confirmar: las reglas C de BUSINESS_RULES.md y las de BUSINESS_RULES_PENDIENTES.md, y el enlace linktr.ee/luzustore, que no se pudo abrir desde el entorno de desarrollo.

## Contraste entre el prompt maestro y LUZU_CONTEXT.md
| Tema | Resolución |
|---|---|
| El contexto prioriza una landing funcional, no todas las fases | Se cerró la Fase 1 antes de abrir la 2 |
| San Justo solo si se confirma | Se publica "Zona Oeste, Buenos Aires". Al cargar `locality`, cambia en títulos y datos estructurados |
| Hay logo oficial | Se quitó el ícono provisorio con letra |
| Asesor: Fase 3 en ambos | Se adelantó la versión por reglas |

## Desarme con scroll (portada, servicio técnico)
`src/components/teardown/`. Para volver a renderizar: `teardown.py` por cada encuadre, después `export-teardown.mjs`, y subir el número de versión de la carpeta en `config.ts` y en el exportador. Si cambian las posiciones finales, revisar `labels.ts`.
El modelo es propio y genérico: disposición plausible, no la de un modelo de iPhone real. Para más realismo hace falta un modelo 3D con licencia o fotos de un desarme real del taller.

## Demo
`npm run build:demo` empaqueta las páginas reales para verlas sin hosting. Los equipos y precios son ficticios y está avisado en pantalla. No reemplaza a la web: no tiene servidor ni aparece en buscadores.

## Datos a verificar
Las capacidades por modelo en `domain/iphone-models.ts` se cargaron por conocimiento general; solo las de iPhone 17 Pro, 17 Pro Max, Air y 18 Pro se contrastaron con resultados de búsqueda. Revisar contra support.apple.com.

## Próximos pasos
1. Cargar los datos de arriba y publicar una vista previa, con autorización.
2. Fase 2: el responsable autorizó un proyecto gratuito de Supabase el 26/12/2026. No se creó: falta conectar su cuenta. Después pidió hacerlo "como Barbanaza", que está en Base44; falta que confirme la plataforma.
3. Hecho en la rama `claude/fase-2-base-de-datos`: migración con permisos por fila y 41 comprobaciones locales. Falta aplicarla, guardar solicitudes desde la web y el panel.
