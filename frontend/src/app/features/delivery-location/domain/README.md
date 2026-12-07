# Dominio de "Ubicación de entrega" (portable)

Archivos **TypeScript puros, sin Angular ni dependencias**. Se pueden copiar tal cual (o transpilar
a JavaScript) e integrarlos en cualquier sistema que ya arme el mensaje de pedido por WhatsApp.

| Archivo               | Responsabilidad                                                        |
| --------------------- | ---------------------------------------------------------------------- |
| `geo.ts`              | Tipos de coordenadas y enlace de Google Maps (no requiere API key)     |
| `geolocation.ts`      | Obtener la ubicación actual del navegador con errores tipados y claros |
| `text.ts`             | Limpieza del texto escrito por el usuario                              |
| `location-message.ts` | Bloque de ubicación para el mensaje y URL final de WhatsApp            |
