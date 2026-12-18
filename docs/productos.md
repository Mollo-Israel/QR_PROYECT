# Feature: productos con lector de QR y códigos de barras

Pantalla `/app/productos`: listado de productos con búsqueda y CRUD completo. Lo central es el
**alta escaneando** un código QR o de barras con la cámara del celular o de la PC.

## Flujo

1. **Listado** de productos con búsqueda por nombre o código. Desde cada fila se puede ver el
   detalle, editar o eliminar.
2. **"+ Agregar producto"** abre directamente el **escáner** (la cámara trasera en el celular). El
   código **se lee solo**. Si no hay cámara: **subir una foto** o **escribir el código** a mano.
3. El sistema **valida si el código ya está registrado**:
   - **Sí:** muestra el **producto a detalle** ("Este código ya está registrado en el sistema"),
     con las opciones Editar, Eliminar o Escanear otro.
   - **No:** abre el **formulario con el código ya cargado** en texto plano (no editable), su tipo
     detectado (QR, EAN-13…) y la vista previa. La persona completa **nombre y cantidad** y guarda.
     Si se escaneó el código equivocado: **"Escanear otro"**.

## Configuración de los códigos

Cada producto guarda el **código** (texto plano), su **tipo** (formato) y su **origen**:

| Origen    | Significado                      |
| --------- | -------------------------------- |
| Escaneado | Leído con la cámara o desde foto |
| Manual    | Escrito por el usuario           |

**Formatos que se pueden escanear:** QR, EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, ITF y Codabar.
El backend valida cada formato; por ejemplo, rechaza un EAN-13 con el dígito verificador incorrecto.

> Los códigos se guardan **tal como están impresos**. Un **UPC-A** (12 dígitos, productos de EE. UU.)
> lo entrega el lector como EAN-13 con un `0` delante (`0051111407592`); ese `0` no está en la
> etiqueta, así que se quita y se guarda `051111407592` como UPC-A. Así el mismo producto se reconoce
> igual si se escanea o si se escribe a mano (con o sin ese `0`).
>
> Escrito a mano: 8, 12 o 13 dígitos se validan como EAN/UPC (con su dígito de control); cualquier
> otro texto se registra como QR.

## Cómo funciona el lector

- **Solo lee lo que está dentro del recuadro blanco**, así un código vecino (otro producto en la
  misma caja u hoja) no se confunde con el que se apunta.
- Si hay **más de un código dentro del recuadro** no acepta ninguno y pide acercar la cámara.
- Exige **leer el mismo código 3 veces seguidas** (menos de medio segundo) antes de darlo por bueno,
  para descartar lecturas falsas. Con una foto subida, la foto debe tener un solo código.

- Usa **ZXing** (el motor de lectura de códigos más usado, compilado a WebAssembly) con la API
  estándar `BarcodeDetector`. Funciona igual en Chrome, Safari y Firefox, en el celular y en la PC.
- **No envía imágenes a ningún servidor**: todo se procesa en el navegador. El motor (~950 kB) se
  sirve desde la propia aplicación (`/zxing/zxing_reader.wasm`) y solo se descarga al abrir el escáner.
- La cámara se apaga al leer el código o al cerrar el escáner.

| Situación                        | Comportamiento                                                 |
| -------------------------------- | -------------------------------------------------------------- |
| Permiso de cámara denegado       | Mensaje guiado y opción de subir una foto                      |
| Sin cámara o cámara ocupada      | Mensaje específico y opción de subir una foto                  |
| Página sin HTTPS                 | Se explica y se ofrece subir una foto                          |
| Foto sin código legible          | "No se encontró ningún código…" (pide una foto más cercana)    |
| Código de un formato no admitido | Aviso; sigue leyendo                                           |
| Código ya registrado             | Aviso inmediato; el backend responde 409 si se intenta guardar |

## Arquitectura

```
frontend/src/app/features/products/
├── domain/                   tipos, normalización/validación de códigos, errores de la API
├── data-access/
│   ├── products-api.ts       cliente HTTP del CRUD
│   └── barcode-reader.ts     carga diferida del lector ZXing
├── ui/
│   ├── product-lookup/       paso 1: escanear / escribir y consultar si ya existe
│   ├── code-scanner/         cámara + lectura automática + subir foto
│   ├── product-detail/       ficha del producto
│   ├── code-symbol/          dibuja el QR (qrcode) o las barras (JsBarcode)
│   └── product-form/         nombre y cantidad (el código llega ya leído) + vista previa
└── products-page.*           tabla, búsqueda, modales de alta/edición/eliminación

backend/src/
├── db/                       SQLite (node:sqlite, sin dependencias) + migraciones versionadas
└── modules/products/         rutas → controlador → servicio → repositorio; validación con Zod
```

**Base de datos:** SQLite con el módulo nativo de Node (`node:sqlite`), sin servidor aparte y sin
dependencias. Es un archivo (`DATABASE_PATH`); en Docker vive en el volumen `backend-data`. Las
tablas se crean solas al arrancar (migraciones en `backend/src/db/migrations.ts`). Si más adelante
hace falta PostgreSQL, solo cambia el repositorio.

## API

| Método   | Ruta                                           | Descripción                                              |
| -------- | ---------------------------------------------- | -------------------------------------------------------- |
| `GET`    | `/api/v1/products?search=texto`                | Lista (busca por nombre o código), más recientes primero |
| `GET`    | `/api/v1/products/:id`                         | Detalle                                                  |
| `POST`   | `/api/v1/products`                             | Crea → `201`                                             |
| `PUT`    | `/api/v1/products/:id`                         | Actualiza                                                |
| `DELETE` | `/api/v1/products/:id`                         | Elimina → `204`                                          |
| `GET`    | `/api/v1/products/codes/generate?type=QR_CODE` | Código nuevo sin usar (`QR_CODE` o `EAN_13`)             |

```jsonc
// POST /api/v1/products
{
  "name": "Strawberry",
  "quantity": 5,
  "code": "QR-8F3K2M9XQ7",
  "codeType": "QR_CODE",
  "codeSource": "SCANNED",
}

// 400 VALIDATION_ERROR → error.details.fieldErrors = { "code": ["EAN-13 inválido: …"] }
// 409 CODE_ALREADY_EXISTS → error.details.existingProduct = { "id": 1, "name": "Strawberry" }
// 404 NOT_FOUND
```

## Probar el escáner desde un celular

La cámara, igual que el GPS, exige HTTPS fuera de `localhost`. Se usa el mismo procedimiento que
para el mapa (ver [ubicacion-entrega.md](ubicacion-entrega.md#probar-desde-un-celular)) y se abre
`https://<IP-de-tu-PC>:<puerto>/app/productos`.
