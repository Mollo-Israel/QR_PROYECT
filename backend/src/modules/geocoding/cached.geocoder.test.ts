import { describe, expect, it, vi } from 'vitest';

import { CachedReverseGeocoder } from './cached.geocoder.js';
import type { ReverseGeocoder } from './geocoding.types.js';

function spyGeocoder() {
  const reverse = vi.fn<ReverseGeocoder['reverse']>(() =>
    Promise.resolve({ found: false, provider: 'fake' }),
  );
  return { reverse };
}

describe('CachedReverseGeocoder', () => {
  it('reutiliza el resultado para puntos practicamente iguales', async () => {
    const inner = spyGeocoder();
    const cached = new CachedReverseGeocoder(inner, { ttlMs: 1000 });

    await cached.reverse({ lat: -17.393501, lng: -66.157001 });
    await cached.reverse({ lat: -17.393502, lng: -66.157002 });

    expect(inner.reverse).toHaveBeenCalledTimes(1);
  });

  it('vuelve a consultar cuando expira el TTL', async () => {
    let now = 0;
    const inner = spyGeocoder();
    const cached = new CachedReverseGeocoder(inner, { ttlMs: 1000, now: () => now });

    await cached.reverse({ lat: 1, lng: 1 });
    now = 1001;
    await cached.reverse({ lat: 1, lng: 1 });

    expect(inner.reverse).toHaveBeenCalledTimes(2);
  });

  it('respeta el tamano maximo descartando la entrada mas antigua', async () => {
    const inner = spyGeocoder();
    const cached = new CachedReverseGeocoder(inner, { ttlMs: 1000, maxEntries: 2 });

    await cached.reverse({ lat: 1, lng: 1 });
    await cached.reverse({ lat: 2, lng: 2 });
    await cached.reverse({ lat: 3, lng: 3 });
    await cached.reverse({ lat: 1, lng: 1 });

    expect(inner.reverse).toHaveBeenCalledTimes(4);
  });

  it('desactiva la cache con ttlMs = 0', async () => {
    const inner = spyGeocoder();
    const cached = new CachedReverseGeocoder(inner, { ttlMs: 0 });

    await cached.reverse({ lat: 1, lng: 1 });
    await cached.reverse({ lat: 1, lng: 1 });

    expect(inner.reverse).toHaveBeenCalledTimes(2);
  });
});
