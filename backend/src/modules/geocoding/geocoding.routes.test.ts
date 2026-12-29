import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createTestApp } from '../../test/test-app.js';
import type { ReverseGeocoder } from './geocoding.types.js';

describe('GET /api/v1/geocoding/reverse', () => {
  it('devuelve la direccion del proveedor', async () => {
    const reverse = vi.fn<ReverseGeocoder['reverse']>(() =>
      Promise.resolve({
        found: true as const,
        provider: 'fake',
        address: { formatted: 'Calle 1, Centro', displayName: 'Calle 1, Centro, Bolivia' },
      }),
    );
    const geocoder: ReverseGeocoder = { reverse };

    const res = await request(createTestApp({ geocoder })).get(
      '/api/v1/geocoding/reverse?lat=-17.39&lng=-66.15',
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ found: true, address: { formatted: 'Calle 1, Centro' } });
    expect(reverse).toHaveBeenCalledWith({ lat: -17.39, lng: -66.15 });
  });

  it('responde 200 con found=false si no hay direccion', async () => {
    const res = await request(createTestApp()).get('/api/v1/geocoding/reverse?lat=0&lng=0');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ found: false, provider: 'fake' });
  });

  it.each([
    ['sin parametros', ''],
    ['latitud fuera de rango', '?lat=91&lng=0'],
    ['longitud no numerica', '?lat=0&lng=abc'],
  ])('responde 400 VALIDATION_ERROR: %s', async (_case, query) => {
    const res = await request(createTestApp()).get(`/api/v1/geocoding/reverse${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});
