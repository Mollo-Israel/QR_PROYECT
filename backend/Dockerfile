# syntax=docker/dockerfile:1

# Etapas:
#   development -> recarga en caliente (tsx watch); usada por compose.dev.yaml
#   build       -> compila TypeScript a dist/
#   production  -> imagen final minima: solo dist + dependencias de produccion, usuario sin root

ARG NODE_VERSION=24.15.0

# ---------- base ----------
FROM node:${NODE_VERSION}-alpine AS base
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false
WORKDIR /app
# /app/data: carpeta de la base SQLite (se monta como volumen; el volumen hereda este propietario)
RUN mkdir -p /app/data && chown -R node:node /app
USER node

# ---------- deps (todas las dependencias, para desarrollo y build) ----------
FROM base AS deps
COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 \
    npm ci

# ---------- development ----------
FROM deps AS development
ENV NODE_ENV=development
COPY --chown=node:node . .
EXPOSE 3000
# Variables de entorno: las inyecta Docker Compose (no se usa .env dentro del contenedor).
CMD ["npx", "tsx", "watch", "--clear-screen=false", "src/server.ts"]

# ---------- build ----------
FROM deps AS build
COPY --chown=node:node . .
RUN npm run build

# ---------- prod-deps (solo dependencias de runtime) ----------
FROM base AS prod-deps
COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 \
    npm ci --omit=dev --ignore-scripts

# ---------- production ----------
FROM node:${NODE_VERSION}-alpine AS production
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/app/data/app.db
WORKDIR /app
RUN mkdir -p /app/data && chown node:node /app/data
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "--enable-source-maps", "dist/server.js"]
