import { httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { API_BASE_URL } from '../../../core/config/api.config';

export interface HealthStatus {
  status: 'ok';
  uptime: number;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class HealthApi {
  readonly #baseUrl = inject(API_BASE_URL);

  /** Recurso reactivo con el estado del backend. Debe crearse en un contexto de inyeccion. */
  statusResource() {
    return httpResource<HealthStatus>(() => `${this.#baseUrl}/health`);
  }
}
