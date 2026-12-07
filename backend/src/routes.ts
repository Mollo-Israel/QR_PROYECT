import { Router } from 'express';

import { createHealthRouter } from './modules/health/health.routes.js';

/** Registro central de modulos de la API v1. Cada modulo nuevo se monta aqui. */
export function createApiRouter(): Router {
  const router = Router();

  router.use('/health', createHealthRouter());

  return router;
}
