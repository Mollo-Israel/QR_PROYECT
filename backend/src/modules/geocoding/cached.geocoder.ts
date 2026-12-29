import type { GeoPoint, ReverseGeocodeResult, ReverseGeocoder } from './geocoding.types.js';

interface CacheEntry {
  value: ReverseGeocodeResult;
  expiresAt: number;
}

export interface CacheOptions {
  ttlMs: number;
  maxEntries?: number;
  now?: () => number;
}

/** 5 decimales ~ 1 metro: puntos practicamente iguales comparten resultado. */
function cacheKey({ lat, lng }: GeoPoint): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/** Decorador con cache en memoria (TTL + tamano maximo) para cualquier ReverseGeocoder. */
export class CachedReverseGeocoder implements ReverseGeocoder {
  readonly #inner: ReverseGeocoder;
  readonly #ttlMs: number;
  readonly #maxEntries: number;
  readonly #now: () => number;
  readonly #cache = new Map<string, CacheEntry>();

  constructor(inner: ReverseGeocoder, { ttlMs, maxEntries = 1000, now = Date.now }: CacheOptions) {
    this.#inner = inner;
    this.#ttlMs = ttlMs;
    this.#maxEntries = maxEntries;
    this.#now = now;
  }

  async reverse(point: GeoPoint): Promise<ReverseGeocodeResult> {
    if (this.#ttlMs === 0) return this.#inner.reverse(point);

    const key = cacheKey(point);
    const hit = this.#cache.get(key);
    if (hit && hit.expiresAt > this.#now()) return hit.value;

    const value = await this.#inner.reverse(point);
    this.#cache.delete(key);
    this.#cache.set(key, { value, expiresAt: this.#now() + this.#ttlMs });

    if (this.#cache.size > this.#maxEntries) {
      const oldest = this.#cache.keys().next().value;
      if (oldest !== undefined) this.#cache.delete(oldest);
    }
    return value;
  }
}
