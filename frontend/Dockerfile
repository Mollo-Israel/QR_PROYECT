# syntax=docker/dockerfile:1

# Etapas:
#   development -> ng serve con recarga en caliente; usada por compose.dev.yaml
#   build       -> compila la app Angular para produccion
#   local       -> nginx con HTTP para localhost y HTTPS para la red de pruebas
#   production  -> nginx sin root para un despliegue con TLS externo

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
RUN npx ng build --configuration production \
    && test -s dist/frontend/browser/index.html \
    && test -s dist/frontend/browser/zxing/zxing_reader.wasm

# ---------- servidor web comun ----------
FROM nginxinc/nginx-unprivileged:${NGINX_VERSION}-alpine AS web
# Destino de /api; el entrypoint de nginx sustituye ${API_UPSTREAM} en la plantilla al arrancar.
ENV API_UPSTREAM=http://backend:3000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]

# Las claves se crean al arrancar, nunca al construir la imagen.
FROM web AS local
USER root
RUN apk add --no-cache openssl curl \
    && mkdir -p /var/lib/qr-tls && chown nginx:nginx /var/lib/qr-tls
COPY --chmod=755 nginx/local-tls.sh /docker-entrypoint.d/15-local-tls.sh
COPY nginx/local-tls.conf /etc/nginx/qr-local-tls.conf
USER nginx
EXPOSE 8443
HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=5 \
  CMD curl -fsS http://127.0.0.1:8080/healthz >/dev/null \
   && curl -fsS --cacert /var/lib/qr-tls/qr-local.crt https://127.0.0.1:8443/api/v1/health >/dev/null

FROM web AS production
