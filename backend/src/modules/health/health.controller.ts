import type { Request, Response } from 'express';

import type { HealthService } from './health.service.js';

export class HealthController {
  readonly #service: HealthService;

  constructor(service: HealthService) {
    this.#service = service;
  }

  getStatus = (_req: Request, res: Response): void => {
    res.status(200).json(this.#service.getStatus());
  };
}
