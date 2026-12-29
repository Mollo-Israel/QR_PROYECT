import { Router } from 'express';

import type { Database } from './db/database.js';
import { createGeocodingRouter } from './modules/geocoding/geocoding.routes.js';
import type { ReverseGeocoder } from './modules/geocoding/geocoding.types.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createProductsRouter } from './modules/products/products.routes.js';

export interface ApiDependencies {
  db: Database;
  geocoder: ReverseGeocoder;
}

/** Registro central de modulos de la API v1. Cada modulo nuevo se monta aqui. */
export function createApiRouter({ db, geocoder }: ApiDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter());
  router.use('/geocoding', createGeocodingRouter(geocoder));
  router.use('/products', createProductsRouter(db));

  return router;
}
