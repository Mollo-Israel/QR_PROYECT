import type { HttpResourceRequest } from '@angular/common/http';

import type { GeoPoint } from '../domain/geo';

/** Contrato de GET /api/v1/geocoding/reverse (ver backend/src/modules/geocoding). */
export type ReverseGeocodeResponse =
  | {
      found: true;
      provider: string;
      address: { formatted: string; displayName: string } & Record<string, string>;
    }
  | { found: false; provider: string };

export function reverseGeocodeRequest(baseUrl: string, point: GeoPoint): HttpResourceRequest {
  return {
    url: `${baseUrl}/geocoding/reverse`,
    params: { lat: point.lat.toFixed(6), lng: point.lng.toFixed(6) },
  };
}
