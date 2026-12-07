import type { GeoPoint } from './geo';

export interface GeoFix {
  point: GeoPoint;
  /** Radio de precision en metros reportado por el dispositivo. */
  accuracyM: number;
}

export type GeolocationErrorCode =
  'UNSUPPORTED' | 'INSECURE_CONTEXT' | 'PERMISSION_DENIED' | 'POSITION_UNAVAILABLE' | 'TIMEOUT';

/** Mensajes listos para mostrar al usuario: siempre indican como continuar. */
export const GEOLOCATION_ERROR_MESSAGES: Readonly<Record<GeolocationErrorCode, string>> = {
  UNSUPPORTED: 'Tu navegador no permite obtener la ubicación. Marca tu ubicación tocando el mapa.',
  INSECURE_CONTEXT:
    'La ubicación automática solo funciona en páginas seguras (https). Marca tu ubicación tocando el mapa.',
  PERMISSION_DENIED:
    'No diste permiso para acceder a tu ubicación. Actívalo en los ajustes del navegador o marca tu ubicación tocando el mapa.',
  POSITION_UNAVAILABLE:
    'No pudimos determinar tu ubicación. Revisa que el GPS esté activo o marca tu ubicación tocando el mapa.',
  TIMEOUT:
    'Obtener tu ubicación tardó demasiado. Vuelve a intentarlo o marca tu ubicación tocando el mapa.',
};

export class GeolocationError extends Error {
  readonly code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode) {
    super(GEOLOCATION_ERROR_MESSAGES[code]);
    this.name = 'GeolocationError';
    this.code = code;
  }
}

/** Entorno del navegador inyectable (facilita los tests). */
export interface GeolocationEnvironment {
  geolocation: Geolocation | undefined;
  isSecureContext: boolean;
}

export const DEFAULT_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

const ERROR_CODE_BY_POSITION_ERROR: Readonly<Record<number, GeolocationErrorCode>> = {
  1: 'PERMISSION_DENIED',
  2: 'POSITION_UNAVAILABLE',
  3: 'TIMEOUT',
};

function browserEnvironment(): GeolocationEnvironment {
  return {
    geolocation: typeof navigator === 'undefined' ? undefined : navigator.geolocation,
    isSecureContext: typeof window === 'undefined' ? false : window.isSecureContext,
  };
}

/** Ubicacion actual del dispositivo como Promise, con errores tipados (GeolocationError). */
export function getCurrentPosition(
  options: PositionOptions = DEFAULT_POSITION_OPTIONS,
  env: GeolocationEnvironment = browserEnvironment(),
): Promise<GeoFix> {
  if (!env.isSecureContext) return Promise.reject(new GeolocationError('INSECURE_CONTEXT'));
  const { geolocation } = env;
  if (!geolocation) return Promise.reject(new GeolocationError('UNSUPPORTED'));

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          point: { lat: coords.latitude, lng: coords.longitude },
          accuracyM: Math.round(coords.accuracy),
        }),
      (error) =>
        reject(
          new GeolocationError(ERROR_CODE_BY_POSITION_ERROR[error.code] ?? 'POSITION_UNAVAILABLE'),
        ),
      options,
    );
  });
}
