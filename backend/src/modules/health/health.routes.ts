import { Router } from 'express';

import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';

export function createHealthRouter(): Router {
  const controller = new HealthController(new HealthService());
  const router = Router();

  router.get('/', controller.getStatus);

  return router;
}
