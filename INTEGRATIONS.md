# Integraciones

| Integración | Estado real |
|---|---|
| Enlace a WhatsApp | Implementado y probado. **Inactivo: falta el número** |
| Enlace a Instagram | Activo como alternativa (`ig.me/m/luzu_store`). Probado con respuesta simulada, no contra Instagram |
| Inventario en archivo | Implementado. `content/inventory.json` está vacío |
| Inventario de demostración | Solo desarrollo y vista previa |
| Base de datos | Implementada y probada en local. **Falta crear la real** |
| Avisos a n8n | Código listo, con cola, firma y reintentos. **Nunca se conectó a un n8n real** |
| WhatsApp Business Platform | Listo el aviso de mensaje entrante. **Sin cuenta de Meta, probado con firma simulada.** No envía mensajes |
| Google Calendar | El cliente descarga el turno confirmado (`.ics`). **La sincronización no está hecha**; hay una columna reservada |
| Google Sheets, GA4, Meta Pixel, modelo de lenguaje | **No implementadas** |

## Formato de `content/inventory.json`
```json
[{
  "id": "1", "sku": "LZ-0001", "slug": "iphone-15-128gb-negro-1",
  "modelId": "iphone-15", "storageGb": 128, "color": "Negro",
  "condition": "usado", "batteryPct": 90, "cosmetic": "Como nuevo", "repairHistory": null,
  "priceUsd": 0, "warranty": null, "description": null,
  "photos": [{ "src": "/img/equipos/lz-0001-1.webp", "alt": "iPhone 15 negro, dorso" }],
  "delivery": "inmediata",
  "status": "disponible", "published": true, "featured": false,
  "createdAt": "2026-01-01T12:00:00Z", "confirmedAt": "2026-01-01T12:00:00Z"
}]
```
`priceUsd: 0` del ejemplo es inválido a propósito: hay que poner el precio real. `modelId` sale de `src/domain/iphone-models.ts`. Al volver a confirmar stock se actualiza `confirmedAt`; a las 72 horas el equipo se oculta. Un campo desconocido invalida la fila.

## Avisos a n8n
Un cron llama a `GET /api/tareas/avisos` con `Authorization: Bearer CRON_SECRET`. La web envía cada novedad a `N8N_WEBHOOK_URL` con `X-Luzu-Signature: sha256=…` (HMAC del cuerpo con `N8N_WEBHOOK_SECRET`) y `X-Luzu-Event`, que sirve para descartar repetidos. Si falla, reintenta con espera creciente, hasta 12 veces.

Ningún aviso le escribe a un cliente por sí mismo. Para recordatorios o seguimientos, el flujo tiene que consultar antes el permiso registrado en `consents`.

## Webhook de WhatsApp
Dirección: `/api/webhooks/whatsapp`. Marca "conversación iniciada" en el cliente con ese teléfono. Clic, conversación y venta son tres datos distintos en el panel.

## Google Sheets (Fase 3)
Una sola dirección: planilla → base → web. Cuenta de servicio con lectura sobre una hoja que contenga solo las columnas públicas. Nunca publicar la planilla completa.

## Medición
Los clics de contacto, los compartidos y el asesor completado se cuentan en la base propia, sin cookies. Los enlaces `/canje`, `/lista` y `/bateria` son para Instagram y anotan la campaña.

Para GA4 o Meta: conectar en `track()` (`components/commerce/visit.ts`), actualizar la CSP y la política de privacidad, y pedir consentimiento antes de cargar scripts.
