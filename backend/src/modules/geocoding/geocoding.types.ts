export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Direccion normalizada, independiente del proveedor de geocodificacion. */
export interface Address {
  /** Direccion corta y legible para mostrar y enviar (ej. "Av. Heroinas 123, Centro, Cochabamba"). */
  formatted: string;
  /** Direccion completa tal como la devuelve el proveedor. */
  displayName: string;
  road?: string;
  houseNumber?: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  country?: string;
  postcode?: string;
}

export type ReverseGeocodeResult =
  { found: true; address: Address; provider: string } | { found: false; provider: string };

/** Contrato de cualquier proveedor (Nominatim, Google, Mapbox...). */
export interface ReverseGeocoder {
  reverse(point: GeoPoint): Promise<ReverseGeocodeResult>;
}
