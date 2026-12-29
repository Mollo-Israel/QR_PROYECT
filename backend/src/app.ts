import { randomUUID } from 'node:crypto';

import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

import type { Env } from './config/env.js';
import type { Database } from './db/database.js';
import { createReverseGeocoder } from './modules/geocoding/geocoding.routes.js';
import type { ReverseGeocoder } from './modules/geocoding/geocoding.types.js';
import { createApiRouter } from './routes.js';
import { errorHandler } from './shared/middlewares/error-handler.js';
import { notFoundHandler } from './shared/middlewares/not-found.js';

export const API_PREFIX = '/api/v1';
const HEALTH_PATH = `${API_PREFIX}/health`;
const REQUEST_ID_MAX_LENGTH = 128;

export interface AppDependencies {
  env: Env;
  logger: Logger;
  db: Database;
  /** Inyectable para tests; por defecto se construye a partir de env. */
  geocoder?: ReverseGeocoder;
}

/**
 * Fabrica de la aplicacion Express. No abre puertos: eso lo hace server.ts.
 * Asi la app puede instanciarse en tests con dependencias controladas.
 */
export function createApp({ env, logger, db, geocoder }: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' &&
          incoming.length > 0 &&
          incoming.length <= REQUEST_ID_MAX_LENGTH
            ? incoming
            : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      customLogLevel: (_req, res, err) => {
        if (err !== undefined || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      autoLogging: { ignore: (req) => req.url === HEALTH_PATH },
      // Log compacto: sin volcar cabeceras completas en cada peticion.
      serializers: {
        req: (req: { id: unknown; method: string; url: string; remoteAddress?: string }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress,
        }),
        res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
      },
    }),
  );

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use(
    API_PREFIX,
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (req) => req.originalUrl === HEALTH_PATH,
    }),
  );

  app.use(API_PREFIX, createApiRouter({ db, geocoder: geocoder ?? createReverseGeocoder(env) }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
