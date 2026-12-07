import { Router } from 'express';

import { createGeocodingRouter } from './modules/geocoding/geocoding.routes.js';
import type { ReverseGeocoder } from './modules/geocoding/geocoding.types.js';
import { createHealthRouter } from './modules/health/health.routes.js';

export interface ApiDependencies {
  geocoder: ReverseGeocoder;
}

/** Registro central de modulos de la API v1. Cada modulo nuevo se monta aqui. */
export function createApiRouter({ geocoder }: ApiDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/geocoding', createGeocodingRouter(geocoder));

  return router;
}
