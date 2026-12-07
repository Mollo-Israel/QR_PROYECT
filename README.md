# QR Project

Aplicación web full-stack: **Angular 22** (frontend) + **Node.js 24 / Express 5** (API REST), ambos en **TypeScript** y preparados para ejecutarse con **Docker**.

| Capa     | Tecnología                                                                      |
| -------- | ------------------------------------------------------------------------------- |
| Frontend | Angular 22 (standalone, zoneless, signals, `httpResource`), SCSS, Vitest        |
| Backend  | Express 5, TypeScript 6, Zod (validación), SQLite (`node:sqlite`), Pino, Helmet |
| Calidad  | ESLint (type-aware), Prettier, Vitest + Supertest, GitHub Actions               |
| Infra    | Docker multi-stage, Docker Compose (dev con hot reload + prod con nginx)        |

---

## Funcionalidades

| Ruta             | Funcionalidad                                                                                                                                                                                                       | Documentación                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `/app/map`       | **Ubicación de entrega** en el pedido por WhatsApp: mapa, "usar mi ubicación", limpiar, dirección por geocodificación inversa y enlace de Google Maps adjuntos al mensaje                                           | [docs/ubicacion-entrega.md](docs/ubicacion-entrega.md) |
| `/app/productos` | **Productos con lector QR / código de barras**: listado con búsqueda y CRUD; al agregar se escanea el código: si ya existe muestra su detalle, si no abre el formulario con el código cargado. Base de datos SQLite | [docs/productos.md](docs/productos.md)                 |

---

## Inicio rápido (recomendado: Docker)

**Requisitos:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (o Docker Engine + Compose v2.22+) y Git. No necesitas Node instalado.

```bash
git clone <URL_DEL_REPOSITORIO> qr-project
cd qr-project
cp .env.example .env            # opcional: solo si necesitas cambiar puertos
docker compose up --build --watch
```

| Servicio | URL                                 |
| -------- | ----------------------------------- |
| Frontend | http://localhost:4200               |
| API      | http://localhost:3000/api/v1/health |

`--watch` sincroniza tus cambios en `src/` con los contenedores: el backend se reinicia solo y Angular recarga el navegador. Si cambias un `package.json`, la imagen se reconstruye automáticamente.

```bash
docker compose down                 # parar
docker compose logs -f backend      # ver logs de un servicio
docker compose exec backend sh      # abrir una shell dentro del contenedor
```

### Probar la build de producción

```bash
docker compose -f compose.prod.yaml up --build -d
# http://localhost:8080  (nginx sirve Angular y hace proxy de /api al backend)
docker compose -f compose.prod.yaml down
```

La base de datos SQLite vive en el volumen `backend-data`: sobrevive a `down`/`up` y a las reconstrucciones. Para empezar de cero: `docker compose down -v`.

---

## Desarrollo sin Docker (opcional)

Requiere **Node.js 24.15+** (ver `.nvmrc`).

```bash
# Terminal 1 - API
cd backend
cp .env.example .env
npm ci
npm run dev                 # http://localhost:3000

# Terminal 2 - Frontend
cd frontend
npm ci
npm start                   # http://localhost:4200 (proxy de /api -> localhost:3000)
```

Si tu API local usa otro puerto: `API_PROXY_TARGET=http://localhost:3100 npm start`.

---

## Scripts

Disponibles en `backend/` y `frontend/` (ejecutar dentro de cada carpeta):

| Script                  | Descripción                                  |
| ----------------------- | -------------------------------------------- |
| `npm run dev` / `start` | Servidor de desarrollo                       |
| `npm run build`         | Build de producción                          |
| `npm test`              | Tests (`test:ci` en frontend, sin watch)     |
| `npm run lint`          | ESLint                                       |
| `npm run typecheck`     | Comprobación de tipos                        |
| `npm run format`        | Formatea con Prettier (`format:check` en CI) |

---

## Arquitectura

```
.
├── backend/                     API REST (Express 5 + TypeScript, ESM)
│   ├── src/
│   │   ├── config/              env.ts (validación con Zod), logger.ts (Pino)
│   │   ├── modules/             Un directorio por dominio funcional
│   │   │   └── health/          *.routes.ts -> *.controller.ts -> *.service.ts
│   │   ├── shared/
│   │   │   ├── errors/          AppError + contrato de respuesta de error
│   │   │   └── middlewares/     error-handler, not-found
│   │   ├── test/                Utilidades de test (no entran en el build)
│   │   ├── routes.ts            Registro de módulos bajo /api/v1
│   │   ├── app.ts               createApp(): construye Express (sin abrir puertos)
│   │   └── server.ts            Arranque, apagado ordenado (SIGTERM/SIGINT)
│   └── Dockerfile               development | build | production
├── frontend/                    Angular 22
│   ├── src/app/
│   │   ├── core/                Singletons transversales: config, interceptores HTTP
│   │   ├── layout/              Estructura visual (shell: cabecera, contenido, pie)
│   │   ├── features/            Una carpeta por funcionalidad, cargada en diferido (lazy)
│   │   │   └── home/
│   │   │       └── data-access/ Servicios de API de la feature
│   │   └── shared/              (crear al necesitarla) componentes/pipes reutilizables sin estado
│   ├── nginx/                   Configuración de nginx para producción
│   ├── proxy.conf.mjs           Proxy /api del servidor de desarrollo
│   └── Dockerfile               development | build | production (nginx sin root)
├── compose.yaml                 Desarrollo (hot reload)
├── compose.prod.yaml            Producción
└── .github/workflows/ci.yml     Lint, tipos, tests, build y smoke test de Docker
```

### Decisiones clave

- **Mismo origen para el navegador.** El frontend llama siempre a `/api/v1` (relativo). En desarrollo lo redirige el dev-server de Angular y en producción nginx. No hay URLs del backend dentro del bundle ni problemas de CORS.
- **Configuración validada al arrancar.** `backend/src/config/env.ts` valida todas las variables de entorno con Zod: si falta o sobra algo inválido, la API no arranca (fail fast).
- **Errores centralizados con un contrato único.** Cualquier error llega a `error-handler.ts` y se responde como `{ error: { code, message, details?, requestId } }`. En el frontend, `apiErrorInterceptor` lo convierte en `ApiError`. Los errores inesperados devuelven 500 sin filtrar detalles internos.
- **Trazabilidad.** Cada petición tiene un `x-request-id` (lo genera nginx o la API) que aparece en logs y respuestas de error.
- **App desacoplada del servidor.** `createApp({ env, logger })` permite testear la API completa con Supertest sin abrir puertos.
- **Imágenes seguras y pequeñas.** Multi-stage, usuario sin root, solo dependencias de producción, sistema de archivos de solo lectura y `no-new-privileges` en producción.

### Añadir un módulo al backend

1. Crea `backend/src/modules/<nombre>/` con `<nombre>.routes.ts`, `<nombre>.controller.ts`, `<nombre>.service.ts` y sus tests `*.test.ts`.
2. Valida la entrada con Zod en el controlador. Un `ZodError` se convierte automáticamente en un 400 `VALIDATION_ERROR`:

   ```ts
   const CreateItemSchema = z.object({ name: z.string().min(1) });

   create = async (req: Request, res: Response) => {
     const input = CreateItemSchema.parse(req.body);
     res.status(201).json(await this.#service.create(input));
   };
   ```

3. Lanza `AppError.notFound()`, `AppError.conflict()`, etc. para errores de negocio.
4. Registra el router en `backend/src/routes.ts`.

### Añadir una feature al frontend

1. `npx ng generate component features/<nombre>/<nombre>-page` (OnPush por defecto).
2. Servicios de API en `features/<nombre>/data-access/`, usando `inject(API_BASE_URL)`.
3. Añade la ruta con `loadComponent` en `src/app/app.routes.ts`.

---

## Variables de entorno

| Archivo                | Uso                                                   |
| ---------------------- | ----------------------------------------------------- |
| `.env.example`         | Puertos del host y niveles de log para Docker Compose |
| `backend/.env.example` | Configuración de la API al ejecutarla sin Docker      |

Copia el `.example` a `.env`. Los archivos `.env` están en `.gitignore`: **nunca subas secretos al repositorio**.

---

## Problemas frecuentes

- **Puerto ocupado** (`port is already allocated`) o la app responde algo inesperado: otro proceso usa el puerto. Cámbialo en `.env` (por ejemplo `BACKEND_PORT=3100`) y vuelve a levantar.
- **Los cambios no se reflejan:** asegúrate de usar `--watch` (o ejecuta `docker compose watch` en otra terminal).
- **Windows:** usa Docker Desktop con backend WSL 2. El repositorio fuerza finales de línea LF (`.gitattributes`); no lo cambies.
- **Dependencias desincronizadas tras un `git pull`:** `docker compose up --build --watch`.

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para el flujo de trabajo del equipo.
