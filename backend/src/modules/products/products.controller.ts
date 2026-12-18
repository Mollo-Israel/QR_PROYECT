import type { Request, Response } from 'express';

import type { ProductsService } from './products.service.js';
import {
  generateCodeQuerySchema,
  listProductsQuerySchema,
  lookupQuerySchema,
  productIdSchema,
  productInputSchema,
} from './products.schemas.js';

export class ProductsController {
  readonly #service: ProductsService;

  constructor(service: ProductsService) {
    this.#service = service;
  }

  list = (req: Request, res: Response): void => {
    const { search } = listProductsQuerySchema.parse(req.query);
    res.json({ items: this.#service.list(search) });
  };

  /** Siempre 200: que el codigo no exista es una respuesta normal, no un error. */
  lookup = (req: Request, res: Response): void => {
    const { code } = lookupQuerySchema.parse(req.query);
    const product = this.#service.findByCode(code);
    res.json(product ? { found: true, product } : { found: false });
  };

  get = (req: Request, res: Response): void => {
    const { id } = productIdSchema.parse(req.params);
    res.json(this.#service.get(id));
  };

  create = (req: Request, res: Response): void => {
    const input = productInputSchema.parse(req.body);
    res.status(201).json(this.#service.create(input));
  };

  update = (req: Request, res: Response): void => {
    const { id } = productIdSchema.parse(req.params);
    const input = productInputSchema.parse(req.body);
    res.json(this.#service.update(id, input));
  };

  remove = (req: Request, res: Response): void => {
    const { id } = productIdSchema.parse(req.params);
    this.#service.remove(id);
    res.status(204).end();
  };

  generateCode = (req: Request, res: Response): void => {
    const { type } = generateCodeQuerySchema.parse(req.query);
    res.json(this.#service.generateCode(type));
  };
}
