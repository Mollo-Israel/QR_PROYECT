import { Router } from 'express';

import type { Database } from '../../db/database.js';
import { ProductsController } from './products.controller.js';
import { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

export function createProductsRouter(db: Database): Router {
  const controller = new ProductsController(new ProductsService(new ProductsRepository(db)));
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  // Antes de "/:id" para que "lookup" y "codes" no se interpreten como id.
  router.get('/lookup', controller.lookup);
  router.get('/codes/generate', controller.generateCode);
  router.get('/:id', controller.get);
  router.put('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
