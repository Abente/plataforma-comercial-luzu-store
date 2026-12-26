# Integraciones

| Integración | Estado real |
|---|---|
| Enlace a WhatsApp | Implementado y probado. **Inactivo: falta el número** |
| Enlace a Instagram | Activo como alternativa (`ig.me/m/luzu_store`). Probado con respuesta simulada, no contra Instagram |
| Inventario en archivo | Implementado. `content/inventory.json` está vacío |
| Inventario de demostración | Solo desarrollo y vista previa |
| Supabase, Google Sheets, n8n, GA4, Meta, OpenAI, WhatsApp API | **No implementadas** |

## Formato de `content/inventory.json`
```json
[{
  "id": "1", "sku": "LZ-0001", "slug": "iphone-15-128gb-negro-1",
  "modelId": "iphone-15", "storageGb": 128, "color": "Negro",
  "condition": "usado", "batteryPct": 90, "cosmetic": "Como nuevo", "repairHistory": null,
  "priceUsd": 0, "warranty": null, "description": null,
  "photos": [{ "src": "/img/equipos/lz-0001-1.webp", "alt": "iPhone 15 negro, dorso" }],
  "status": "disponible", "published": true, "featured": false,
  "createdAt": "2026-01-01T12:00:00Z", "confirmedAt": "2026-01-01T12:00:00Z"
}]
```
`priceUsd: 0` del ejemplo es inválido a propósito: hay que poner el precio real. `modelId` sale de `src/domain/iphone-models.ts`. Al volver a confirmar stock se actualiza `confirmedAt`; a las 72 horas el equipo se oculta. Un campo desconocido invalida la fila.

## Google Sheets (Fase 3)
Una sola dirección: planilla → base → web. Cuenta de servicio con lectura sobre una hoja que contenga solo las columnas públicas. Nunca publicar la planilla completa.

## Medición (Fase 3)
Conectar los clics en `ContactLink` y los envíos en los formularios. Eventos definidos en el prompt maestro. Actualizar la CSP y la política de privacidad, y pedir consentimiento antes de cargar scripts.
