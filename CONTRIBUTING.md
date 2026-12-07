# Guía de contribución

## Flujo de ramas

- `main`: siempre desplegable. Protegida: solo se actualiza mediante Pull Request.
- `develop`: integración del trabajo en curso.
- Ramas de trabajo desde `develop`: `feat/<descripcion-corta>`, `fix/<...>`, `chore/<...>`, `docs/<...>`.

```bash
git switch develop && git pull
git switch -c feat/generar-qr
# ...trabajo y commits...
git push -u origin feat/generar-qr     # y abre un PR hacia develop
```

## Commits: Conventional Commits

```
<tipo>(<ámbito opcional>): <descripción en imperativo>

feat(backend): add QR generation endpoint
fix(frontend): handle network errors on home page
```

Tipos: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `style`.
Ámbitos habituales: `backend`, `frontend`, `docker`, `ci`.

Configura tu identidad de Git antes del primer commit, con el mismo email de tu cuenta de GitHub:

```bash
git config --global user.name "Tu Nombre"
git config --global user.email "tu-email@ejemplo.com"
```

## Antes de abrir un Pull Request

En cada carpeta que hayas tocado (`backend/` y/o `frontend/`):

```bash
npm run format
npm run lint
npm run typecheck
npm test            # en frontend: npm run test:ci
```

La CI ejecuta lo mismo y además construye y prueba las imágenes Docker de producción. Un PR necesita la CI en verde y al menos una aprobación.

## Reglas del código

- TypeScript estricto: no uses `any`; usa `unknown` y valida.
- Backend: toda entrada externa (body, query, params, env) se valida con Zod. Errores de negocio con `AppError`.
- Frontend: componentes standalone con `OnPush`, signals para el estado y features cargadas en diferido.
- Toda funcionalidad nueva lleva sus tests.
- Nada de secretos en el código ni en el repositorio: usa variables de entorno y actualiza los `.env.example`.
