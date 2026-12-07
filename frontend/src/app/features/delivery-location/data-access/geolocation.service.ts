import { Injectable } from '@angular/core';

import { getCurrentPosition, type GeoFix } from '../domain/geolocation';

/** Envoltorio inyectable de la API de geolocalizacion (se sustituye en los tests). */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  getCurrentPosition(): Promise<GeoFix> {
    return getCurrentPosition();
  }
}
