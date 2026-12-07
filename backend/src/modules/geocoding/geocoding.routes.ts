import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../../config/env.js';
import { CachedReverseGeocoder } from './cached.geocoder.js';
import { GeocodingController } from './geocoding.controller.js';
import type { ReverseGeocoder } from './geocoding.types.js';
import { NominatimReverseGeocoder } from './nominatim.geocoder.js';

/** Proveedor por defecto a partir de la configuracion. Cambiar de proveedor = otra clase aqui. */
export function createReverseGeocoder(env: Env): ReverseGeocoder {
  const nominatim = new NominatimReverseGeocoder({
    baseUrl: env.GEOCODING_BASE_URL,
    userAgent: env.GEOCODING_USER_AGENT,
    language: env.GEOCODING_LANGUAGE,
    timeoutMs: env.GEOCODING_TIMEOUT_MS,
    email: env.GEOCODING_EMAIL,
  });
  return new CachedReverseGeocoder(nominatim, { ttlMs: env.GEOCODING_CACHE_TTL_MS });
}

export function createGeocodingRouter(geocoder: ReverseGeocoder): Router {
  const controller = new GeocodingController(geocoder);
  const router = Router();

  // Limite propio por cliente: protege la cuota del proveedor externo.
  router.use(
    rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false }),
  );
  router.get('/reverse', controller.reverse);

  return router;
}
