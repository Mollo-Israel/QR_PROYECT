# syntax=docker/dockerfile:1

# Etapas:
#   development -> ng serve con recarga en caliente; usada por compose.yaml
#   build       -> compila la app Angular para produccion
#   production  -> nginx sin root sirviendo los estaticos y haciendo de proxy inverso hacia la API

ARG NODE_VERSION=24.15.0
ARG NGINX_VERSION=1.30

# ---------- base ----------
FROM node:${NODE_VERSION}-alpine AS base
ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NG_CLI_ANALYTICS=false
WORKDIR /app
RUN chown node:node /app
USER node

# ---------- deps ----------
FROM base AS deps
COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 \
    npm ci

# ---------- development ----------
FROM deps AS development
COPY --chown=node:node . .
EXPOSE 4200
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "4200"]

# ---------- build ----------
FROM deps AS build
COPY --chown=node:node . .
RUN npx ng build --configuration production

# ---------- production ----------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION}-alpine AS production
# Destino de /api; el entrypoint de nginx sustituye ${API_UPSTREAM} en la plantilla al arrancar.
ENV API_UPSTREAM=http://backend:3000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]
