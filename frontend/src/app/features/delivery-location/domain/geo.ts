export interface GeoPoint {
  lat: number;
  lng: number;
}

/** 6 decimales ~ 11 cm: precision de sobra para una entrega. */
const COORD_DECIMALS = 6;

export function isValidGeoPoint(point: GeoPoint): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    Math.abs(point.lat) <= 90 &&
    Math.abs(point.lng) <= 180
  );
}

export function formatCoordinates({ lat, lng }: GeoPoint): string {
  return `${lat.toFixed(COORD_DECIMALS)},${lng.toFixed(COORD_DECIMALS)}`;
}

/**
 * Enlace universal de Google Maps (Maps URLs). No necesita API key y en el movil
 * abre la app de Google Maps con el punto marcado.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export function buildGoogleMapsLink(point: GeoPoint): string {
  return `https://www.google.com/maps/search/?api=1&query=${formatCoordinates(point)}`;
}
