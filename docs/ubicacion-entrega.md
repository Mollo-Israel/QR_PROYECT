# Mi ubicación

Abre [el mapa local](http://localhost:4200/app/map) después de iniciar el proyecto con `docker compose up --build`.

1. Toca el mapa o pulsa **Seleccionar mi ubicación** y acepta el permiso del navegador.
2. El marcador y la caja **Enlace de Google Maps** se actualizan con el punto elegido. Puedes arrastrar el marcador o tocar otro punto para ajustar la ubicación.
3. Pulsa **Copiar link** y pega la URL donde quieras con Ctrl+V, ⌘V o la opción Pegar de tu dispositivo.
4. **Limpiar** cancela la búsqueda de GPS y elimina el marcador y el enlace de la pantalla. El contenido del portapapeles se conserva.

## Permisos y precisión

- Para usar el GPS abre la aplicación en `localhost` o por HTTPS. Si el navegador deniega el permiso, puedes seguir marcando el punto manualmente.
- El navegador busca la mejor lectura hasta 12 segundos y se detiene si alcanza una precisión de 30 m. Si el margen de error supera los 100 m, revisa el círculo de precisión y ajusta el marcador antes de copiar.
- Una selección manual cancela la búsqueda de GPS pendiente. La posición elegida siempre tiene prioridad sobre las lecturas que lleguen después.
- Si la copia automática falla, el enlace queda seleccionado para copiarlo con Ctrl+C, ⌘C o el menú del dispositivo.

## Prueba desde un celular

Con Node.js 24 instalado, ejecuta en `frontend/` lo siguiente en la misma red Wi-Fi que el teléfono.

```bash
npm ci
npm run start:mobile -- --port 4300
```

Abre `https://<IP-de-tu-PC>:4300/app/map` en el teléfono. El servidor de desarrollo usa un certificado local.

## Implementación

La ruta carga directamente `LocationPicker`. Leaflet muestra las teselas de OpenStreetMap y permite mover el marcador. `LocationPickerStore` genera en el navegador el enlace de Google Maps a partir de la latitud y longitud con seis decimales.

El servicio independiente `GET /api/v1/geocoding/reverse?lat=...&lng=...` sigue disponible en el backend para otros clientes. La pantalla del mapa funciona sin consultarlo. Las variables `GEOCODING_USER_AGENT` y `GEOCODING_EMAIL` solo afectan al servicio de geocodificación.
