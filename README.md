# QR Project

Angular (frontend) + Node/Express (API), todo con Docker.

## 1. Funcionalidades

### Ubicación de entrega — `/app/map`

1. Agregas productos al **Carrito**.
2. **Agregar mi ubicación** → se abre el mapa.
3. **Usar mi ubicación actual** (GPS) o tocas el mapa / arrastras el pin.
4. La dirección se llena sola (puedes corregirla y añadir una referencia).
5. **Confirmar** → **Ordenar por WhatsApp**: el mensaje lleva la dirección y un enlace de Google Maps.

### Productos con QR / código de barras — `/app/productos`

1. Lista de productos con búsqueda, ver, editar y eliminar.
2. **+ Agregar producto** → se abre la cámara.
3. Pones **un solo código** dentro del recuadro:
   - **Ya registrado** → muestra el detalle del producto.
   - **Nuevo** → abre el formulario con el código ya cargado; llenas nombre y cantidad y guardas.

Sin cámara: se puede subir una foto o escribir el código.

## 2. Librerías y servicios

| Para qué                     | Qué se usa                                                         |
| ---------------------------- | ------------------------------------------------------------------ |
| Mapa                         | **Leaflet** + mapas de **OpenStreetMap**                           |
| Dirección a partir del punto | **Nominatim** (OpenStreetMap), consultado desde el backend         |
| GPS                          | Geolocalización del navegador                                      |
| Cámara                       | `getUserMedia` del navegador (requiere HTTPS o `localhost`)        |
| Leer QR y códigos de barras  | **barcode-detector** con **ZXing** (WebAssembly, funciona offline) |
| Dibujar el QR                | **qrcode**                                                         |
| Dibujar el código de barras  | **JsBarcode**                                                      |
| Guardar productos            | **SQLite** (incluido en Node, sin instalar nada)                   |

Detalle técnico: [docs/ubicacion-entrega.md](docs/ubicacion-entrega.md) · [docs/productos.md](docs/productos.md)

## 3. Cómo ejecutarlo

**Necesitas:** Git y Docker Desktop (abierto).

```bash
git clone https://github.com/Mollo-Israel/QR_PROYECT.git
cd QR_PROYECT
docker compose up --build --watch
```

Abre en el navegador:

- http://localhost:4200/app/map
- http://localhost:4200/app/productos

**¿Puerto ocupado?** Copia `.env.example` como `.env`, cambia `FRONTEND_PORT` o `BACKEND_PORT` y vuelve a levantar.

**Parar:** `Ctrl+C`. **Borrar los productos guardados:** `docker compose down -v`.

### Probar en el celular (cámara y GPS)

El celular exige HTTPS. Necesitas además **Node.js 24**. Con Docker corriendo, en otra terminal:

```bash
cd frontend
npm ci
npx ng serve --host 0.0.0.0 --ssl --port 4300
```

1. Busca la IP de tu PC con `ipconfig` (ej. `192.168.0.9`).
2. En el celular (mismo Wi-Fi) abre `https://TU_IP:4300/app/productos`.
3. Acepta el aviso de seguridad y el permiso de cámara.

> Si cambiaste `BACKEND_PORT`, antes del `ng serve` ejecuta (PowerShell): `$env:API_PROXY_TARGET="http://localhost:TU_PUERTO"`
