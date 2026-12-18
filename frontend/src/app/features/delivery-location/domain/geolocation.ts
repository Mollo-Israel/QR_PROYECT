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

export interface WatchPositionOptions {
  /** Al alcanzar esta precision (m) se deja de escuchar y se usa ese punto. */
  desiredAccuracyM: number;
  /** Tiempo maximo de escucha; al vencer se usa la mejor lectura obtenida. */
  maxWaitMs: number;
  /** Se llama cada vez que llega una lectura mas precisa que la anterior. */
  onProgress?: (fix: GeoFix) => void;
  /** Permite interrumpir la escucha al elegir otro punto, limpiar o salir. */
  signal?: AbortSignal;
}

/**
 * Ubicacion actual del dispositivo, refinada: escucha varias lecturas (watchPosition)
 * y se queda con la MAS PRECISA. La primera lectura suele ser aproximada (red/IP) y
 * el GPS la mejora en segundos. Errores tipados con GeolocationError.
 */
export function watchBestPosition(
  { desiredAccuracyM, maxWaitMs, onProgress, signal }: WatchPositionOptions,
  env: GeolocationEnvironment = browserEnvironment(),
): Promise<GeoFix> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  if (!env.isSecureContext) return Promise.reject(new GeolocationError('INSECURE_CONTEXT'));
  const { geolocation } = env;
  if (!geolocation) return Promise.reject(new GeolocationError('UNSUPPORTED'));

  return new Promise((resolve, reject) => {
    let best: GeoFix | null = null;
    const watch: { id?: number } = {};
    let finished = false;

    const cancel = (): void => finish();
    const finish = (error?: GeolocationError): void => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      if (watch.id !== undefined) geolocation.clearWatch(watch.id);
      if (signal?.aborted) reject(signal.reason);
      else if (best) resolve(best);
      else reject(error ?? new GeolocationError('TIMEOUT'));
    };

    const timer = setTimeout(() => finish(), maxWaitMs);
    signal?.addEventListener('abort', cancel);

    watch.id = geolocation.watchPosition(
      ({ coords }) => {
        if (finished) return;
        const fix: GeoFix = {
          point: { lat: coords.latitude, lng: coords.longitude },
          accuracyM: Math.round(coords.accuracy),
        };
        if (!best || fix.accuracyM < best.accuracyM) {
          best = fix;
          onProgress?.(fix);
        }
        if (fix.accuracyM <= desiredAccuracyM) finish();
      },
      (error) =>
        finish(
          new GeolocationError(ERROR_CODE_BY_POSITION_ERROR[error.code] ?? 'POSITION_UNAVAILABLE'),
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: maxWaitMs },
    );
    // Por si el navegador respondio de forma sincrona antes de tener el id.
    if (finished) geolocation.clearWatch(watch.id);
  });
}
