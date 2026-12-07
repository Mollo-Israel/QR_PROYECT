# Feature: ubicación de entrega en el pedido por WhatsApp

Agrega al flujo de pedido existente (carrito → mensaje → WhatsApp) un paso opcional en el que el
cliente **fija su ubicación en un mapa**. Al mensaje del pedido se adjuntan:

- la **dirección en texto**, obtenida por geocodificación inversa y editable por el cliente;
- una **referencia** opcional ("portón negro", "2do piso"…);
- un **enlace de Google Maps** que abre el punto exacto (en el móvil abre la app de Maps).

Demo funcional: `/app/map` (los productos y el carrito están simulados).

## Flujo de usuario

1. En el carrito (botón **"Carrito"** de la cabecera), el cliente pulsa **"Agregar mi ubicación"** y se abre el modal con el mapa encima.
2. **"Usar mi ubicación actual"** escucha el GPS hasta 12 s y se queda con la lectura **más precisa** (se detiene al llegar a ±30 m). También puede **tocar el mapa** o **arrastrar el pin**.
3. La dirección se completa sola y el cliente puede corregirla. Si no se encuentra, se le pide que la escriba.
4. **"Limpiar ubicación"** quita el punto fijado.
5. **"Confirmar ubicación"** cierra el modal y el bloque se agrega al mensaje.
6. **"Ordenar por WhatsApp"** abre `wa.me` con el mensaje completo.

Ejemplo del bloque que se agrega al final del mensaje actual:

```text
📍 *Ubicación de entrega:*
Plaza 14 de Septiembre, Centro Histórico, Cochabamba
Referencia: Portón negro, 2do piso
🗺️ Ver en el mapa: https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000
```

## Validaciones y casos controlados

| Situación                                               | Comportamiento                                                                            |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| El cliente niega el permiso de ubicación                | Mensaje guiado: puede activarlo en el navegador o marcar el punto en el mapa              |
| GPS desactivado, sin señal o demora (más de 15 s)       | Mensaje específico para cada caso; el mapa sigue disponible para marcar a mano            |
| Página sin HTTPS o navegador sin geolocalización        | Se explica y se ofrece marcar el punto en el mapa                                         |
| Ubicación aproximada (100 m – 1 km)                     | Se fija el pin, aviso "ubicación aproximada (±N m)" y se encuadra el círculo de precisión |
| Ubicación muy imprecisa (más de 1 km, ej. por IP en PC) | **No se pone pin**: se muestra la zona estimada y se pide tocar el punto exacto           |
| No se encuentra dirección para el punto                 | Aviso y **dirección obligatoria escrita a mano**; el enlace se envía igual                |
| El servicio de direcciones falla o no responde          | Aviso, botón "vuelve a intentarlo" y opción de escribir la dirección                      |
| Dirección vacía o demasiado corta (menos de 5 caract.)  | No permite confirmar y muestra el error en el campo                                       |
| Texto del cliente con saltos de línea o muy largo       | Se normaliza (una línea; máx. 200 caracteres la dirección, 120 la referencia)             |
| Reabrir para cambiar la ubicación                       | Conserva la dirección y la referencia que el cliente dejó                                 |

## Arquitectura

```
frontend/src/app/features/delivery-location/
├── domain/                 ← TypeScript PURO (sin Angular): portable a cualquier sistema
│   ├── geo.ts              tipos, validación y enlace de Google Maps
│   ├── geolocation.ts      GPS del navegador con errores tipados y mensajes en español
│   ├── text.ts             limpieza del texto del usuario
│   └── location-message.ts bloque del mensaje + URL de WhatsApp (codificación UTF-8 correcta)
├── data-access/            llamada al endpoint de geocodificación
├── location-picker.store.ts estado y reglas del selector (signals)
└── ui/
    ├── location-map/       mapa Leaflet (pin arrastrable, clic, precisión)
    └── location-picker/    el modal: botones, dirección, referencia, validación

backend/src/modules/geocoding/
├── geocoding.routes.ts     GET /api/v1/geocoding/reverse (con límite de peticiones propio)
├── nominatim.geocoder.ts   proveedor Nominatim (OpenStreetMap)
├── cached.geocoder.ts      caché en memoria (24 h por defecto)
└── throttle.ts             máximo 1 petición por segundo hacia Nominatim (su política de uso)
```

### ¿Por qué la dirección se consulta desde el backend y no desde el navegador?

- **Se puede cambiar de proveedor** (Nominatim → Google, Mapbox…) sin tocar el frontend: basta con otra clase que implemente `ReverseGeocoder`.
- **Las API keys quedan ocultas** en el servidor si en el futuro se usa un proveedor de pago.
- **Se cumplen las políticas de uso** (User-Agent identificado, 1 petición por segundo) y la caché reduce las llamadas.

## API

`GET /api/v1/geocoding/reverse?lat=-17.3935&lng=-66.157`

```jsonc
// 200: dirección encontrada
{ "found": true, "provider": "nominatim",
  "address": { "formatted": "Plaza 14 de Septiembre, Centro Histórico, Cochabamba",
               "displayName": "…", "road": "…", "neighbourhood": "…", "city": "…", "country": "Bolivia" } }

// 200: el punto no tiene dirección
{ "found": false, "provider": "nominatim" }

// 400 VALIDATION_ERROR (coordenadas inválidas) · 502 GEOCODING_UNAVAILABLE · 504 GEOCODING_TIMEOUT
// 429 si se superan 30 consultas por minuto desde el mismo cliente
```

## Cómo integrarlo en el sistema existente

**Opción A: su sistema también usa Angular.** Copiar `features/delivery-location/` y
`shared/ui/modal-dialog/`, añadir `leaflet` a sus dependencias y su CSS a `angular.json`, y montar
`<app-location-picker>` dentro de su carrito. Al confirmar, hay que concatenar
`buildLocationMessageLines(ubicacion)` a su mensaje.

**Opción B: cualquier otro stack (PHP, JS clásico, React…).** La lógica cabe en un script. Esqueleto
mínimo con Leaflet desde CDN; la versión completa con validaciones es la de `domain/` y
`location-picker.store.ts`:

```html
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

<div id="mapa" style="height: 320px"></div>
<button type="button" id="btn-ubicacion">Usar mi ubicación actual</button>
<button type="button" id="btn-limpiar">Limpiar ubicación</button>
<textarea id="direccion" placeholder="Dirección"></textarea>
<input id="referencia" placeholder="Referencia (opcional)" />

<script>
  const mapa = L.map('mapa').setView([-17.3935, -66.157], 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  }).addTo(mapa);

  let marcador = null;
  let punto = null;

  async function fijar(lat, lng) {
    punto = { lat, lng };
    if (marcador) marcador.setLatLng(punto);
    else {
      marcador = L.marker(punto, { draggable: true }).addTo(mapa);
      marcador.on('dragend', () => fijar(marcador.getLatLng().lat, marcador.getLatLng().lng));
    }
    mapa.setView(punto, 17);
    try {
      // Endpoint de este proyecto (o uno equivalente en su backend).
      const res = await fetch(`/api/v1/geocoding/reverse?lat=${lat}&lng=${lng}`);
      const data = res.ok ? await res.json() : { found: false };
      document.getElementById('direccion').value = data.found ? data.address.formatted : '';
    } catch {
      document.getElementById('direccion').value = '';
    }
  }

  mapa.on('click', (e) => fijar(e.latlng.lat, e.latlng.lng));
  document.getElementById('btn-ubicacion').onclick = () =>
    navigator.geolocation.getCurrentPosition(
      // Una PC sin GPS/Wi-Fi solo da una estimacion por IP (±decenas de km): no la uses como punto exacto.
      (pos) =>
        pos.coords.accuracy > 1000
          ? alert('Solo pudimos estimar tu zona. Toca tu ubicación exacta en el mapa.')
          : fijar(pos.coords.latitude, pos.coords.longitude),
      () => alert('No pudimos obtener tu ubicación. Marca tu ubicación tocando el mapa.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  document.getElementById('btn-limpiar').onclick = () => {
    marcador?.remove();
    marcador = null;
    punto = null;
    document.getElementById('direccion').value = '';
  };

  /** Agregar al final del mensaje que ya arma su sistema. */
  function bloqueUbicacion() {
    if (!punto) return '';
    const referencia = document.getElementById('referencia').value.trim();
    return [
      '',
      '',
      '📍 *Ubicación de entrega:*',
      document.getElementById('direccion').value.trim() || 'Dirección no especificada (ver mapa)',
      referencia ? `Referencia: ${referencia}` : null,
      `🗺️ Ver en el mapa: https://www.google.com/maps/search/?api=1&query=${punto.lat.toFixed(6)},${punto.lng.toFixed(6)}`,
    ]
      .filter((linea) => linea !== null)
      .join('\n');
  }

  // const url = `https://wa.me/${telefono}?text=${encodeURIComponent(mensajeActual + bloqueUbicacion())}`;
</script>
```

## Observaciones sobre el mensaje actual del sistema del cliente

Al revisar la captura del mensaje que hoy genera su sistema se ven dos detalles que esta
implementación ya evita:

1. **Aparece `�` en lugar de un emoji** (antes de "Detalle del Pedido"). Suele deberse a que el
   texto no se codifica en UTF-8 al construir la URL. Hay que usar `encodeURIComponent(mensaje)`
   (no `escape()`) y guardar los archivos en UTF-8.
2. **`*Encendedor a presión *` y `(Cajita )`**: el espacio antes del `*` de cierre hace que WhatsApp
   **no aplique la negrita**. Hay que quitar los espacios sobrantes (`trim()`) de los nombres antes
   de envolverlos en `*`.

## Precisión de la ubicación (importante)

El navegador entrega la mejor posición que **el dispositivo** puede calcular:

- **Celular con GPS:** de 5 a 30 m. Es el caso real de los clientes que piden desde el móvil.
- **Laptop con Wi-Fi:** de 20 a 100 m (posicionamiento por redes Wi-Fi cercanas).
- **PC de escritorio por cable:** solo **por IP**, con ±10–50 km (aproximadamente la ciudad). Ningún código puede mejorar eso; por eso en ese caso no se fija un pin falso y se pide marcar el punto en el mapa.

## Puesta en producción

| Tema                  | Demo (actual)                                      | Recomendación para producción                                                                                              |
| --------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Teselas del mapa      | `tile.openstreetmap.org` (gratis, uso moderado)    | Con tráfico real, un proveedor de teselas (MapTiler, Stadia, Google). Se cambia en `DELIVERY_LOCATION_CONFIG.tileUrl`      |
| Direcciones           | Nominatim público (máx. 1 petición/s, sin API key) | Configurar `GEOCODING_EMAIL` y un `GEOCODING_USER_AGENT` propio; con volumen, un Nominatim propio o un proveedor comercial |
| HTTPS                 | `localhost` cuenta como seguro                     | **Obligatorio**: sin HTTPS el navegador bloquea el GPS (el mapa manual sigue funcionando)                                  |
| Teléfono de WhatsApp  | `59177998582` (591 = Bolivia + 77998582)           | Número del comercio en `ORDER_DEMO_CONFIG.whatsappPhone` (formato internacional, solo dígitos)                             |
| Ubicación obligatoria | No (`locationRequired: false`)                     | Según el negocio: `true` si todos los pedidos son a domicilio                                                              |

## Probar desde un celular

La geolocalización exige HTTPS fuera de `localhost`. En la misma red Wi-Fi:

```bash
cd frontend && npm run start:mobile   # https://<IP-de-tu-PC>:4200 (certificado autofirmado: aceptar el aviso)
```

Requiere el backend en marcha (`npm run dev` en `backend/` o `docker compose up backend`).
