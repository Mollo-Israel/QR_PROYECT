import { InjectionToken } from '@angular/core';

/**
 * URL base de la API. Es relativa a proposito: en desarrollo el dev-server de
 * Angular la redirige al backend (proxy.conf.mjs) y en produccion lo hace nginx.
 * Asi el navegador siempre habla con el mismo origen y no se necesita CORS.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1',
});
