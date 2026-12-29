import { buildGoogleMapsLink, formatCoordinates, isValidGeoPoint } from './geo';

describe('geo', () => {
  it('formatea coordenadas con 6 decimales', () => {
    expect(formatCoordinates({ lat: -17.3935, lng: -66.157 })).toBe('-17.393500,-66.157000');
  });

  it('construye el enlace universal de Google Maps', () => {
    expect(buildGoogleMapsLink({ lat: -17.3935, lng: -66.157 })).toBe(
      'https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000',
    );
  });

  it('valida rangos de latitud y longitud', () => {
    expect(isValidGeoPoint({ lat: -17.39, lng: -66.15 })).toBe(true);
    expect(isValidGeoPoint({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidGeoPoint({ lat: 0, lng: Number.NaN })).toBe(false);
  });
});
