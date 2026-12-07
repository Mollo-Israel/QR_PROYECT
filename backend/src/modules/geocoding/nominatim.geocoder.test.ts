import { describe, expect, it, vi } from 'vitest';

import { AppError } from '../../shared/errors/app-error.js';
import { NominatimReverseGeocoder, toAddress } from './nominatim.geocoder.js';

const noThrottle = <T>(task: () => Promise<T>) => task();

function geocoderWith(fetchFn: typeof fetch, email?: string) {
  return new NominatimReverseGeocoder({
    baseUrl: 'https://nominatim.example.org',
    userAgent: 'TestAgent/1.0',
    language: 'es',
    timeoutMs: 1000,
    email,
    fetchFn,
    throttle: noThrottle,
  });
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('NominatimReverseGeocoder', () => {
  it('envia los parametros y el User-Agent requeridos por Nominatim', async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse({ error: 'x' })));

    await geocoderWith(fetchFn, 'dev@example.com').reverse({ lat: -17.39, lng: -66.15 });

    const [url, init] = fetchFn.mock.calls[0] ?? [];
    const requested = url as URL;
    expect(requested.origin + requested.pathname).toBe('https://nominatim.example.org/reverse');
    expect(Object.fromEntries(requested.searchParams)).toMatchObject({
      format: 'jsonv2',
      lat: '-17.39',
      lon: '-66.15',
      addressdetails: '1',
      'accept-language': 'es',
      email: 'dev@example.com',
    });
    expect(init?.headers).toMatchObject({ 'User-Agent': 'TestAgent/1.0' });
  });

  it('devuelve una direccion normalizada cuando la encuentra', async () => {
    const fetchFn = vi.fn<typeof fetch>(() =>
      Promise.resolve(
        jsonResponse({
          display_name: 'Avenida Heroinas, Centro, Cochabamba, Bolivia',
          address: {
            road: 'Avenida Heroinas',
            house_number: '123',
            suburb: 'Centro',
            city: 'Cochabamba',
            country: 'Bolivia',
          },
        }),
      ),
    );

    const result = await geocoderWith(fetchFn).reverse({ lat: -17.39, lng: -66.15 });

    expect(result).toEqual({
      found: true,
      provider: 'nominatim',
      address: {
        formatted: 'Avenida Heroinas 123, Centro, Cochabamba',
        displayName: 'Avenida Heroinas, Centro, Cochabamba, Bolivia',
        road: 'Avenida Heroinas',
        houseNumber: '123',
        neighbourhood: 'Centro',
        city: 'Cochabamba',
        country: 'Bolivia',
      },
    });
  });

  it('devuelve found=false cuando Nominatim no encuentra direccion', async () => {
    const fetchFn = vi.fn<typeof fetch>(() =>
      Promise.resolve(jsonResponse({ error: 'Unable to geocode' })),
    );

    await expect(geocoderWith(fetchFn).reverse({ lat: 0, lng: 0 })).resolves.toEqual({
      found: false,
      provider: 'nominatim',
    });
  });

  it('lanza 502 si el proveedor responde con error HTTP', async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse({}, 503)));

    await expect(geocoderWith(fetchFn).reverse({ lat: 0, lng: 0 })).rejects.toMatchObject({
      statusCode: 502,
      code: 'GEOCODING_UNAVAILABLE',
    });
  });

  it('lanza 504 si el proveedor no responde a tiempo', async () => {
    const fetchFn = vi.fn<typeof fetch>(() =>
      Promise.reject(new DOMException('timeout', 'TimeoutError')),
    );

    const error: unknown = await geocoderWith(fetchFn)
      .reverse({ lat: 0, lng: 0 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ statusCode: 504, code: 'GEOCODING_TIMEOUT' });
  });

  it('conserva la subruta de una URL base propia', async () => {
    const fetchFn = vi.fn<typeof fetch>(() => Promise.resolve(jsonResponse({ error: 'x' })));
    const geocoder = new NominatimReverseGeocoder({
      baseUrl: 'https://maps.example.org/nominatim',
      userAgent: 'TestAgent/1.0',
      language: 'es',
      timeoutMs: 1000,
      fetchFn,
      throttle: noThrottle,
    });

    await geocoder.reverse({ lat: 0, lng: 0 });

    expect((fetchFn.mock.calls[0]?.[0] as URL).pathname).toBe('/nominatim/reverse');
  });
});

describe('toAddress', () => {
  it('usa display_name si no hay componentes utiles', () => {
    expect(toAddress('Lugar remoto, Bolivia').formatted).toBe('Lugar remoto, Bolivia');
  });

  it('usa alternativas cuando faltan calle o ciudad', () => {
    const address = toAddress('x', { pedestrian: 'Paseo El Prado', town: 'Quillacollo' });
    expect(address.formatted).toBe('Paseo El Prado, Quillacollo');
  });
});
