import { InjectionToken } from '@angular/core';

import type { GeoPoint } from './domain/geo';

export interface DeliveryLocationConfig {
  /** Centro inicial del mapa antes de fijar una ubicacion. */
  defaultCenter: GeoPoint;
  defaultZoom: number;
  /** Zoom al fijar un punto. */
  focusZoom: number;
  /** Precision (m) con la que se deja de esperar al GPS. */
  desiredAccuracyM: number;
  /** Tiempo maximo esperando lecturas mas precisas del GPS. */
  locateTimeoutMs: number;
  /** A partir de esta precision (m) se avisa que la ubicacion es aproximada. */
  approximateAccuracyM: number;
  /** A partir de esta precision (m) NO se fija pin: solo se muestra la zona y el usuario marca el punto. */
  coarseAccuracyM: number;
  /** Longitud minima de la direccion escrita para considerarla valida. */
  addressMinLength: number;
  tileUrl: string;
  tileAttribution: string;
  tileMaxZoom: number;
}

export const DEFAULT_DELIVERY_LOCATION_CONFIG: DeliveryLocationConfig = {
  defaultCenter: { lat: -17.3935, lng: -66.157 }, // Cochabamba, Bolivia
  defaultZoom: 13,
  focusZoom: 17,
  desiredAccuracyM: 30,
  locateTimeoutMs: 12_000,
  approximateAccuracyM: 100,
  coarseAccuracyM: 1000,
  addressMinLength: 5,
  // Teselas de OpenStreetMap: gratis y sin API key (uso moderado, con atribucion obligatoria).
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  tileMaxZoom: 19,
};

export const DELIVERY_LOCATION_CONFIG = new InjectionToken<DeliveryLocationConfig>(
  'DELIVERY_LOCATION_CONFIG',
  { providedIn: 'root', factory: () => DEFAULT_DELIVERY_LOCATION_CONFIG },
);
