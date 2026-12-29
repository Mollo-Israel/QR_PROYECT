import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

import { GeolocationService } from './data-access/geolocation.service';
import { DELIVERY_LOCATION_CONFIG } from './delivery-location.config';
import { buildGoogleMapsLink, type GeoPoint } from './domain/geo';
import { GeolocationError } from './domain/geolocation';

interface Selection {
  point: GeoPoint;
  /** Solo el GPS proporciona un radio de precisión. */
  accuracyM: number | null;
}

@Injectable()
export class LocationPickerStore {
  readonly #config = inject(DELIVERY_LOCATION_CONFIG);
  readonly #geolocation = inject(GeolocationService);
  readonly #request = signal<AbortController | null>(null);
  readonly #selection = signal<Selection | null>(null);

  readonly selection = this.#selection.asReadonly();
  readonly locating = computed(() => this.#request() !== null);
  readonly error = signal<string | null>(null);
  readonly link = computed(() => {
    const selection = this.selection();
    return selection ? buildGoogleMapsLink(selection.point) : '';
  });
  readonly approximate = computed(
    () => (this.selection()?.accuracyM ?? 0) > this.#config.approximateAccuracyM,
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.#request()?.abort());
  }

  async locate(): Promise<void> {
    if (this.locating()) return;
    const request = new AbortController();
    this.#request.set(request);
    this.error.set(null);
    try {
      const fix = await this.#geolocation.locate({
        desiredAccuracyM: this.#config.desiredAccuracyM,
        maxWaitMs: this.#config.locateTimeoutMs,
        signal: request.signal,
      });
      if (!request.signal.aborted) this.#selection.set(fix);
    } catch (error) {
      if (request.signal.aborted) return;
      this.error.set(
        error instanceof GeolocationError
          ? error.message
          : 'No pudimos obtener tu ubicación. Toca un punto en el mapa.',
      );
    } finally {
      if (this.#request() === request) this.#request.set(null);
    }
  }

  setManualPoint(point: GeoPoint): void {
    this.#stopLocating();
    this.#selection.set({ point, accuracyM: null });
  }

  clear(): void {
    this.#stopLocating();
    this.#selection.set(null);
  }

  #stopLocating(): void {
    this.#request()?.abort();
    this.#request.set(null);
    this.error.set(null);
  }
}
