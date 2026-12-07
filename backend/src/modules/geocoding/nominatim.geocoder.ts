import { z } from 'zod';

import { AppError } from '../../shared/errors/app-error.js';
import type {
  Address,
  GeoPoint,
  ReverseGeocodeResult,
  ReverseGeocoder,
} from './geocoding.types.js';
import { createThrottle, type Throttle } from './throttle.js';

export interface NominatimOptions {
  baseUrl: string;
  userAgent: string;
  language: string;
  timeoutMs: number;
  email?: string | undefined;
  fetchFn?: typeof fetch;
  throttle?: Throttle;
}

const PROVIDER = 'nominatim';
/** Politica de uso de Nominatim: maximo 1 peticion por segundo. */
const NOMINATIM_MIN_INTERVAL_MS = 1000;

const nominatimResponseSchema = z.object({
  display_name: z.string().optional(),
  error: z.string().optional(),
  address: z.record(z.string(), z.string()).optional(),
});

type NominatimAddress = Record<string, string>;

function firstOf(address: NominatimAddress, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = address[key];
    if (value) return value;
  }
  return undefined;
}

export function toAddress(displayName: string, raw: NominatimAddress = {}): Address {
  const road = firstOf(raw, ['road', 'pedestrian', 'footway', 'path', 'residential']);
  const houseNumber = raw['house_number'];
  const neighbourhood = firstOf(raw, ['neighbourhood', 'suburb', 'quarter', 'city_district']);
  const city = firstOf(raw, ['city', 'town', 'village', 'municipality', 'county']);
  const street = road ? [road, houseNumber].filter(Boolean).join(' ') : undefined;

  const parts = [street, neighbourhood, city].filter((part): part is string => Boolean(part));
  const formatted = parts.length > 0 ? [...new Set(parts)].join(', ') : displayName;

  return {
    formatted,
    displayName,
    ...(road && { road }),
    ...(houseNumber && { houseNumber }),
    ...(neighbourhood && { neighbourhood }),
    ...(city && { city }),
    ...(raw['state'] && { state: raw['state'] }),
    ...(raw['country'] && { country: raw['country'] }),
    ...(raw['postcode'] && { postcode: raw['postcode'] }),
  };
}

/** Geocodificacion inversa con Nominatim (OpenStreetMap). No requiere API key. */
export class NominatimReverseGeocoder implements ReverseGeocoder {
  readonly #options: NominatimOptions;
  readonly #fetch: typeof fetch;
  readonly #throttle: Throttle;

  constructor(options: NominatimOptions) {
    this.#options = options;
    this.#fetch = options.fetchFn ?? fetch;
    this.#throttle = options.throttle ?? createThrottle(NOMINATIM_MIN_INTERVAL_MS);
  }

  async reverse({ lat, lng }: GeoPoint): Promise<ReverseGeocodeResult> {
    // Base con "/" final para conservar subrutas (ej. un Nominatim propio en /nominatim).
    const base = this.#options.baseUrl.endsWith('/')
      ? this.#options.baseUrl
      : `${this.#options.baseUrl}/`;
    const url = new URL('reverse', base);
    url.search = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '18',
      addressdetails: '1',
      'accept-language': this.#options.language,
      ...(this.#options.email && { email: this.#options.email }),
    }).toString();

    const response = await this.#throttle(() => this.#request(url));

    if (!response.ok) {
      throw new AppError(502, 'El servicio de direcciones no está disponible', {
        code: 'GEOCODING_UNAVAILABLE',
        details: { upstreamStatus: response.status },
      });
    }

    const parsed = nominatimResponseSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new AppError(502, 'Respuesta inesperada del servicio de direcciones', {
        code: 'GEOCODING_BAD_RESPONSE',
        cause: parsed.error,
      });
    }

    const { display_name: displayName, address, error } = parsed.data;
    if (error !== undefined || !displayName) return { found: false, provider: PROVIDER };

    return { found: true, address: toAddress(displayName, address), provider: PROVIDER };
  }

  async #request(url: URL): Promise<Response> {
    try {
      return await this.#fetch(url, {
        headers: { 'User-Agent': this.#options.userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(this.#options.timeoutMs),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new AppError(504, 'El servicio de direcciones tardó demasiado en responder', {
          code: 'GEOCODING_TIMEOUT',
          cause: error,
        });
      }
      throw new AppError(502, 'No se pudo contactar con el servicio de direcciones', {
        code: 'GEOCODING_UNAVAILABLE',
        cause: error,
      });
    }
  }
}
