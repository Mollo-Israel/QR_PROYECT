import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import * as L from 'leaflet';

import { DELIVERY_LOCATION_CONFIG } from '../../delivery-location.config';
import type { GeoPoint } from '../../domain/geo';
import type { GeoFix } from '../../domain/geolocation';

/** Pin propio en SVG: evita el problema de rutas de las imagenes por defecto de Leaflet. */
const PIN_ICON = L.divIcon({
  className: 'location-map__pin',
  html: `<svg viewBox="0 0 24 36" width="32" height="48" aria-hidden="true">
    <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 24 12 24s12-15 12-24C24 5.4 18.6 0 12 0z" />
    <circle cx="12" cy="12" r="5" fill="#fff" />
  </svg>`,
  iconSize: [32, 48],
  iconAnchor: [16, 48],
});

/**
 * Mapa Leaflet controlado por inputs: muestra el punto y la precision,
 * y emite pointPicked cuando el usuario toca el mapa o arrastra el pin.
 */
@Component({
  selector: 'app-location-map',
  template: `<div
    #container
    class="location-map__canvas"
    role="application"
    aria-label="Mapa: toca para marcar tu ubicación o arrastra el pin para ajustarla"
  ></div>`,
  styleUrl: './location-map.scss',
  // Leaflet crea su propio DOM: los estilos se aplican sin encapsulacion (con prefijo propio).
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'location-map' },
})
export class LocationMap {
  readonly point = input<GeoPoint | null>(null);
  /** Precision del punto GPS (null si el punto se marco a mano). */
  readonly accuracyM = input<number | null>(null);
  /** Zona estimada sin punto exacto (ubicacion muy imprecisa). */
  readonly area = input<GeoFix | null>(null);
  readonly pointPicked = output<GeoPoint>();

  readonly #config = inject(DELIVERY_LOCATION_CONFIG);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');
  #map: L.Map | null = null;
  #marker: L.Marker | null = null;
  #accuracyCircle: L.Circle | null = null;
  #areaCircle: L.Circle | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const map = this.#createMap();
      const resizeObserver = new ResizeObserver(() => map.invalidateSize());
      resizeObserver.observe(this.container().nativeElement);
      destroyRef.onDestroy(() => {
        resizeObserver.disconnect();
        map.remove();
      });
      this.#sync(true);
    });

    effect(() => {
      this.point();
      this.accuracyM();
      this.area();
      this.#sync(false);
    });
  }

  #createMap(): L.Map {
    const { defaultCenter, defaultZoom, tileUrl, tileAttribution, tileMaxZoom } = this.#config;
    const map = L.map(this.container().nativeElement, { zoomControl: true }).setView(
      defaultCenter,
      defaultZoom,
    );
    map.attributionControl.setPrefix(
      '<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>',
    );
    L.tileLayer(tileUrl, { attribution: tileAttribution, maxZoom: tileMaxZoom }).addTo(map);
    map.on('click', (event: L.LeafletMouseEvent) => this.#emit(event.latlng));
    this.#map = map;
    return map;
  }

  /** Refleja el estado (punto, precision, zona) en el mapa. */
  #sync(initial: boolean): void {
    const map = this.#map;
    if (!map) return;
    const point = this.point();
    const accuracyM = this.accuracyM();
    const area = point ? null : this.area();

    this.#accuracyCircle?.remove();
    this.#accuracyCircle = null;
    this.#areaCircle?.remove();
    this.#areaCircle = null;

    if (!point) {
      this.#marker?.remove();
      this.#marker = null;
      if (area) {
        this.#areaCircle = L.circle(area.point, {
          radius: area.accuracyM,
          className: 'location-map__area',
          interactive: false,
        }).addTo(map);
        map.fitBounds(this.#areaCircle.getBounds());
      } else if (!initial) {
        map.setView(this.#config.defaultCenter, this.#config.defaultZoom);
      }
      return;
    }

    if (this.#marker) {
      this.#marker.setLatLng(point);
    } else {
      this.#marker = L.marker(point, {
        icon: PIN_ICON,
        draggable: true,
        keyboard: true,
        title: 'Ubicación de entrega',
      }).addTo(map);
      this.#marker.on('dragend', () => {
        if (this.#marker) this.#emit(this.#marker.getLatLng());
      });
    }

    // Punto marcado a mano: el usuario ya esta mirando ahi, no se mueve el mapa.
    if (accuracyM === null) return;

    this.#accuracyCircle = L.circle(point, {
      radius: accuracyM,
      className: 'location-map__accuracy',
      interactive: false,
    }).addTo(map);

    // Encuadre segun la precision REAL: sin acercar a nivel de calle un punto impreciso.
    if (accuracyM > this.#config.approximateAccuracyM) {
      map.fitBounds(this.#accuracyCircle.getBounds());
    } else {
      map.setView(point, Math.max(map.getZoom(), this.#config.focusZoom));
    }
  }

  #emit(latlng: L.LatLng): void {
    const { lat, lng } = latlng.wrap();
    this.pointPicked.emit({ lat, lng });
  }
}
