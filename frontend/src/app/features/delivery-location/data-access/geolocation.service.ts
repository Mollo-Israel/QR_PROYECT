import { Injectable } from '@angular/core';

import { watchBestPosition, type GeoFix, type WatchPositionOptions } from '../domain/geolocation';

/** Envoltorio inyectable de la API de geolocalizacion (se sustituye en los tests). */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  locate(options: WatchPositionOptions): Promise<GeoFix> {
    return watchBestPosition(options);
  }
}
