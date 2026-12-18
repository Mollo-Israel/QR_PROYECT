# QR Project

Aplicación para registrar productos con QR o código de barras y copiar un enlace de Google Maps. La PC y el celular usan la misma API y la misma base SQLite.

## Clonar y arrancar

Necesitas Git, Docker Desktop abierto con contenedores Linux o Docker Engine con Compose moderno (v2.22 o posterior). Usa una red privada de confianza. La primera construcción descarga imágenes y paquetes. El mapa necesita Internet para mostrar las calles de OpenStreetMap.

**Clona esta rama** mientras el cambio siga en revisión. La rama predeterminada `main` todavía no incluye los dos módulos.

```bash
git clone --branch fix/docker-local-qr-map --single-branch https://github.com/Mollo-Israel/QR_PROYECT.git
cd QR_PROYECT
```

Desde la raíz del proyecto, **un solo comando** levanta todos los servicios.

```bash
docker compose up -d --build --wait
```

[Compose](https://docs.docker.com/reference/cli/docker/compose/up/) construye las imágenes con `--build`, deja los contenedores en segundo plano con `-d` y espera a que los controles de salud pasen con `--wait`. No necesitas instalar Node, npm, Angular, SQLite ni OpenSSL en la PC, abrir una segunda terminal o crear un `.env`.

> **Para probar en Windows y celular a la vez**, usa **`.\probar.ps1`** desde PowerShell en lugar del comando anterior. Detecta la IP de la PC, la incluye en el certificado, ejecuta el mismo Compose y muestra las dos URL. Si tienes más de una interfaz, puedes indicar la correcta con `.\probar.ps1 -Ip 192.168.1.50`. Si tu equipo restringe los scripts, guarda `LAN_IP=192.168.1.50` en `.env` con tu IP real y usa el comando de Docker.

| Abrir | Computadora | Celular en la misma red |
| --- | --- | --- |
| Inicio y QR de prueba | [localhost:4200](http://localhost:4200/) | `https://IP_DE_LA_PC:4300/` |
| Productos | [Agregar o buscar](http://localhost:4200/app/productos) | `https://IP_DE_LA_PC:4300/app/productos` |
| Mapa | [Elegir ubicación](http://localhost:4200/app/map) | `https://IP_DE_LA_PC:4300/app/map` |
| Comprobar la API | [Ver estado](http://localhost:4200/api/v1/health) | `https://IP_DE_LA_PC:4300/api/v1/health` |

## Probar en el celular

1. Conecta la PC y el celular a la misma red privada. En Windows consulta `ipconfig` y busca la IPv4 del adaptador conectado al router. Ignora las direcciones de Docker, WSL y VPN. Si la IP es `192.168.1.50`, abre `https://192.168.1.50:4300/` desde el teléfono. En el teléfono `localhost` apunta al propio teléfono.
2. El servidor genera un certificado local al arrancar. El teléfono no confía automáticamente en esa autoridad. Si el navegador lo exige, sigue los pasos de [confianza del certificado](#confianza-del-certificado). La cámara, GPS y portapapeles dependen de un [contexto seguro](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts) y de los permisos del dispositivo.
3. **QR.** Deja abierta la página de inicio en la PC. En el teléfono entra en **Productos → Agregar producto**, acepta la cámara y apunta al [QR de prueba](frontend/public/qr-prueba.png). Debe mostrar `QR-DEMO-001`. Completa nombre y cantidad, guarda y vuelve a escanear. Debe abrir la ficha existente. Actualiza el listado en la PC para ver el mismo producto. También puedes descargar la imagen desde Inicio y subirla al escáner o escribir el código.
4. **Mapa.** Abre **Mi ubicación**. Toca dos puntos, arrastra el marcador y prueba **Seleccionar mi ubicación**. Comprueba que cambian las coordenadas. Pulsa **Copiar link**, pega en Notas y verifica el enlace. **Limpiar** quita el punto y vacía la caja sin borrar lo copiado.

### Confianza del certificado

El arranque levanta HTTPS en todos los casos. Docker por sí solo desconoce la IP de tu red Wi-Fi. Sin `LAN_IP`, el navegador puede avisar que el certificado no coincide con la dirección, incluso si ya confías en la autoridad. Para incluir **la IP de tu PC**, usa el atajo de Windows o define `LAN_IP` antes de arrancar. En macOS o Linux, sustituye la IP del ejemplo por la de tu PC.

```bash
LAN_IP=192.168.1.50 docker compose up -d --build --wait
```

Si tu teléfono necesita confiar en el certificado, exporta **solo la parte pública** en la PC que controla la prueba.

```bash
docker compose cp frontend:/var/lib/qr-tls/qr-local.crt ./qr-local.crt
docker compose exec frontend openssl x509 -in /var/lib/qr-tls/qr-local.crt -noout -fingerprint -sha256
```

Transfiere `qr-local.crt` por un medio de confianza y comprueba la huella antes de instalarlo en un dispositivo de pruebas autorizado. En [Android](https://support.google.com/pixelphone/answer/2844832?hl=es) busca la opción de instalar un certificado de CA en los ajustes de seguridad. En [iPhone](https://support.apple.com/es-es/102390) instala el perfil y activa la confianza SSL de esa raíz. Retírala al terminar las pruebas. Nunca compartas `server.key`. No instales certificados de procedencia desconocida.

El volumen `local-tls` conserva el certificado entre reinicios. Al cambiar la IP configurada, cambiar los nombres del equipo o renovarse el certificado, se genera una raíz nueva. Usa el mismo método de arranque y actualiza la confianza si cambia la huella. En un equipo administrado puede ser necesario un certificado aprobado por la organización.

## Operación y diagnóstico

| Necesidad | Acción |
| --- | --- |
| Verificar el arranque | `docker compose ps` debe mostrar `frontend` y `backend` en estado `healthy`. Consulta `docker compose logs --tail 80` si hay errores. |
| Parar y conservar los datos | `docker compose down`. Vuelve a ejecutar el comando de arranque. **`down -v` borra productos y certificados** del proyecto. |
| La PC funciona y el teléfono no conecta | Verifica la IP, el prefijo `https://`, puerto 4300, la red de invitados y el aislamiento de clientes. Si corresponde, permite TCP 4300 solo en la red privada. |
| Puerto ocupado | Copia [.env.example](.env.example) a `.env`, cambia `FRONTEND_PORT` o `MOBILE_PORT` y vuelve a levantar. La prueba normal no publica el puerto 3000. |
| Solo probar en PC | Configura `MOBILE_BIND=127.0.0.1` en `.env`. Por defecto, el puerto HTTPS acepta conexiones de la red. |
| Cámara o ubicación bloqueadas | Comprueba los permisos del sistema y del navegador, HTTPS y la confianza del certificado. Siguen disponibles la foto, el código manual y la selección sobre el mapa. |
| Mapa sin calles | Comprueba el acceso desde el dispositivo a `tile.openstreetmap.org`. |
| Editar con recarga automática | Detén el modo de prueba y usa `docker compose -f compose.dev.yaml up --build --watch`. Es un entorno de desarrollo independiente con su propio volumen y puertos locales 4200 y 3000. |
| Validar el empaquetado de producción | `docker compose -f compose.prod.yaml up -d --build --wait` sirve HTTP en el puerto 8080. El despliegue real requiere TLS externo y control de acceso. |

**Alcance de la demo.** Nginx sirve Angular y reenvía `/api` al backend por la red interna. SQLite crea sus tablas automáticamente sobre el [volumen persistente](https://docs.docker.com/engine/storage/volumes/) `backend-data`. El CRUD no pide credenciales. Cualquier equipo con acceso a la URL puede modificar los productos. Usa datos ficticios, no expongas el puerto a Internet y apaga la demo al terminar.

## Librerías y servicios utilizados

Las versiones instaladas figuran en los archivos de bloqueo de [frontend](frontend/package-lock.json) y [backend](backend/package-lock.json).

| Función | Tecnología en esta rama | Dónde se ejecuta |
| --- | --- | --- |
| Interfaz | Angular 22.3.2, TypeScript, RxJS 7.8.2 y SCSS | Navegador. Las pantallas se cargan bajo demanda. |
| API | Node.js 24.15.0, Express 5.3.0 y Zod 4.6.7 | Contenedor backend. Valida peticiones y gestiona productos. |
| Controles y registros | Helmet, cors, express-rate-limit, Pino y pino-http | API. El límite de solicitudes lo aplica el servidor. |
| Cámara y GPS | [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia), [Geolocation](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition) y [Clipboard](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText) | Funciones nativas del navegador, sujetas a permisos. |
| Lectura de QR y barras | [barcode-detector 3.2.5](https://github.com/Sec-ant/barcode-detector) con [zxing-wasm 3.1.8](https://github.com/Sec-ant/zxing-wasm) | Procesamiento local de la cámara o foto. La API recibe el código leído. |
| Dibujo de códigos | [qrcode 1.5.4](https://github.com/soldair/node-qrcode) y [JsBarcode 3.12.3](https://github.com/lindell/JsBarcode) | Canvas para QR y SVG para barras. |
| Mapa y enlace | [Leaflet 1.9.4](https://leafletjs.com/), teselas de OpenStreetMap y [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) | El navegador dibuja el mapa y forma la URL con las coordenadas. El enlace no requiere clave de Google. |
| Dirección postal opcional | Nominatim | La API conserva la geocodificación inversa. El selector de ubicación funciona sin invocarla. |
| Almacenamiento | `node:sqlite` y migraciones SQL | Archivo `/app/data/app.db` en el volumen de Docker. |
| Ejecución y pruebas | Docker Compose, Nginx 1.30, OpenSSL, Vitest, Supertest, ESLint y Prettier | Nginx sirve la web y la API en el mismo origen. OpenSSL crea el certificado en el contenedor de pruebas. |

## Comparativa y recomendación

### Mapa y geolocalización

| Alternativa | Costo | Ventajas y manejo | Límites, rendimiento y escala | Decisión |
| --- | --- | --- | --- | --- |
| **Leaflet + OpenStreetMap** | Sin tarifa por visualizar esta demo | Permite mover el marcador, cambiar el proveedor y dibujar el radio del GPS con poco código. | Las teselas públicas son de capacidad limitada, sin garantía de servicio. Exigen atribución y respetar su [política de uso](https://operations.osmfoundation.org/policies/tiles/). | **Mantener.** Para más tráfico, evaluar otro proveedor de teselas antes de cambiar Leaflet. |
| [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) + mapas vectoriales | Biblioteca abierta. Hay que cotizar las teselas o alojarlas. | Buen control de estilos y capas. Configurar los datos y el estilo exige más trabajo. | Renderiza mediante WebGL. Probar memoria y GPU en teléfonos de gama baja. | Considerar si aparecen muchas capas o estilos dinámicos. |
| [Google Maps JavaScript API](https://developers.google.com/maps/billing-and-pricing/pricing) | Cuota mensual sin cargo y facturación por uso según el servicio | Servicio gestionado. Requiere proyecto, clave, restricciones y control de gastos. | Menos operación de mapas propios. Las cargas, búsquedas y rutas pueden facturarse por separado. | Solo si se necesitan funciones de Google dentro de la página. Para copiar un enlace basta Maps URLs. |
| [Nominatim público](https://operations.osmfoundation.org/policies/nominatim/) | Sin cuota comercial para uso permitido | Útil si vuelve a requerirse una dirección postal. | Máximo global de 1 solicitud por segundo por aplicación. Requiere identificación, atribución y caché. | Mantener fuera del flujo actual. Con volumen, cotizar proveedor o instancia propia. |

**Ejemplo económico.** Según la [tarifa global de Dynamic Maps](https://developers.google.com/maps/billing-and-pricing/pricing) consultada el 17 de diciembre de 2026, 20 000 cargas mensuales de ese servicio supondrían aproximadamente USD 70. Las primeras 10 000 se incluyen sin cargo y las siguientes 10 000 cuestan USD 7 por cada mil. El ejemplo excluye impuestos, descuentos y otros servicios. La aplicación actual genera enlaces y no consume ese servicio de mapas dinámicos.

### QR, códigos de barras y almacenamiento

| Alternativa | Costo | Ventajas y manejo | Límites, rendimiento y escala | Decisión |
| --- | --- | --- | --- | --- |
| **ZXing en WebAssembly** | Sin tarifa por lectura | Un lector para nueve formatos, cámara y fotos. Se sirve desde la aplicación y evita subir imágenes. | Primera descarga del motor de unos 946 kB. La CPU y batería del teléfono influyen. El trabajo de decodificación se reparte entre los dispositivos. | **Mantener.** Se carga al abrir el lector y solo procesa el recuadro de la cámara. |
| [BarcodeDetector nativo](https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector) | Sin biblioteca adicional | Puede evitar descargar el motor en dispositivos compatibles. | Disponibilidad y formatos variables. Mantener dos caminos aumenta las pruebas. | Evaluar como optimización con ZXing de respaldo, tras medir en teléfonos reales. |
| **qrcode + JsBarcode** | Sin pago por símbolo | Dos paquetes especializados. Las vistas previas se generan en el navegador. | Mantener dos dependencias y dibujar todos los símbolos de una lista grande aumenta el trabajo. | **Mantener.** Paginar productos y generar miniaturas visibles antes de cambiar librerías. |
| [bwip-js](https://github.com/metafloor/bwip-js) | Biblioteca abierta | Unifica más de 100 formatos, incluidos códigos 2D. | Hay que adaptar y probar salidas. Importar solo los formatos utilizados ayuda a reducir la descarga. | Interesa si se amplía el catálogo de formatos. |
| **[SQLite](https://sqlite.org/whentouse.html)** | Sin servidor adicional | Configuración mínima y datos en un volumen. Bueno para la PC y varios clientes de prueba. | Solo un escritor simultáneo por archivo. Las operaciones síncronas largas afectan a la API. | **Mantener para pruebas.** Medir tiempos de búsqueda, espera de escritura y tamaño de respuestas. |
| [PostgreSQL](https://www.postgresql.org/docs/current/mvcc-intro.html) | [Sin costo de licencia](https://www.postgresql.org/about/licence/). Añade almacenamiento, operación y respaldos. | Mejor encaje para escrituras concurrentes y varias instancias del backend. | Requiere servidor, conexiones, migraciones y copias de seguridad. | Migrar si hay contención de escritura o se necesita escalar la API horizontalmente. |

**Qué optimizar primero.** En una compilación de referencia, Angular generó 313 kB iniciales antes de compresión. La pantalla del mapa y la de productos se descargan por separado. Para evaluar el lector conviene medir el tiempo hasta la primera lectura con caché fría y caliente. En la API, el listado devuelve todos los resultados y usa búsqueda parcial. Probar paginación y limitar consultas mientras se escribe antes de contratar más infraestructura.

Para esta prueba local no hace falta contratar un servicio de escaneo ni una API de Google. Sí cuentan la máquina, el tráfico de red y las condiciones de [licencia de Docker Desktop](https://docs.docker.com/subscription/desktop-license/) en cada organización.

Más detalles en las guías de [productos](docs/productos.md), [mapa](docs/ubicacion-entrega.md) y [contribución](CONTRIBUTING.md).
