# Feature: productos con lector de QR y códigos de barras

Pantalla `/app/productos`: listado de productos con búsqueda y CRUD completo. Lo central es el
**alta escaneando** un código QR o de barras con la cámara del celular o de la PC.

## Flujo de alta

1. **"+ Nuevo producto"** abre el formulario.
2. **Tipo de registro:** _Código QR_ o _Código de barras_.
3. **Nombre** y **cantidad** (con los botones − / + o escribiendo el número).
4. **Código**, de una de tres formas:
   - **Escanear código**: se abre la cámara (la trasera en el celular) y el código **se lee solo**,
     sin pulsar nada. Sin cámara, se puede **subir una foto** del código.
   - **Generar código**: el sistema crea uno nuevo que no está en uso.
   - **Escribirlo a mano** (por ejemplo, el número impreso bajo las barras).
5. La **vista previa** muestra en vivo el nombre, la cantidad, el código y su símbolo dibujado.
6. **"Crear producto"**.

Si el código escaneado **ya pertenece a otro producto**, se avisa al instante
("Este código ya está registrado en «Fresa»") y el backend impide el duplicado al guardar.

## Configuración de los códigos

Cada producto guarda el **código**, su **tipo** (formato) y su **origen**:

| Origen    | Significado                      |
| --------- | -------------------------------- |
| Escaneado | Leído con la cámara o desde foto |
| Generado  | Creado por el sistema            |
| Manual    | Escrito por el usuario           |

**Códigos que genera el sistema:**

| Tipo de registro | Formato         | Ejemplo         | Regla                                                                                                                    |
| ---------------- | --------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------ |
| QR               | `QR-` + 10 car. | `QR-8F3K2M9XQ7` | Alfabeto Base32 de Crockford (sin I, L, O, U, para no confundirlos con 1 y 0). Más de 10¹⁵ combinaciones                 |
| Código de barras | EAN-13          | `2000000000008` | Prefijo GS1 **20** (reservado para uso interno del comercio: no choca con productos de marca) + 10 dígitos + verificador |

**Formatos que se pueden escanear:** QR, EAN-13, EAN-8, UPC-A, UPC-E, Code 128, Code 39, ITF y Codabar.
El backend valida cada formato; por ejemplo, rechaza un EAN-13 con el dígito verificador incorrecto.

> Un **UPC-A** (12 dígitos, productos de EE. UU.) se lee como su equivalente **EAN-13** con un `0`
> delante (`051111407592` → `0051111407592`). Es el estándar GTIN-13 y es lo mismo que hacen los
> lectores de caja.

## Cómo funciona el lector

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
├── domain/                   tipos, etiquetas, formatos del lector, errores de la API → formulario
├── data-access/
│   ├── products-api.ts       cliente HTTP del CRUD
│   └── barcode-reader.ts     carga diferida del lector ZXing
├── ui/
│   ├── code-scanner/         cámara + lectura automática + subir foto
│   ├── code-symbol/          dibuja el QR (qrcode) o las barras (JsBarcode)
│   └── product-form/         formulario de alta/edición con vista previa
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
  "codeSource": "GENERATED",
}

// 400 VALIDATION_ERROR → error.details.fieldErrors = { "code": ["EAN-13 inválido: …"] }
// 409 CODE_ALREADY_EXISTS → error.details.existingProduct = { "id": 1, "name": "Strawberry" }
// 404 NOT_FOUND
```

## Probar el escáner desde un celular

La cámara, igual que el GPS, exige HTTPS fuera de `localhost`. Se usa el mismo procedimiento que
para el mapa (ver [ubicacion-entrega.md](ubicacion-entrega.md#probar-desde-un-celular)) y se abre
`https://<IP-de-tu-PC>:<puerto>/app/productos`.
