import { httpResource } from '@angular/common/http';
import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';

import { API_BASE_URL } from '../../core/config/api.config';
import { GeolocationService } from './data-access/geolocation.service';
import {
  reverseGeocodeRequest,
  type ReverseGeocodeResponse,
} from './data-access/reverse-geocoding';
import { DELIVERY_LOCATION_CONFIG } from './delivery-location.config';
import { formatCoordinates, type GeoPoint } from './domain/geo';
import { GeolocationError, type GeoFix } from './domain/geolocation';
import {
  ADDRESS_MAX_LENGTH,
  REFERENCE_MAX_LENGTH,
  type DeliveryLocation,
} from './domain/location-message';
import { sanitizeUserText } from './domain/text';

export type AddressStatus = 'idle' | 'loading' | 'found' | 'not-found' | 'error';

/**
 * Estado del selector de ubicacion. Se provee por componente (cada apertura empieza limpia).
 *
 * Flujo: fijar punto (GPS o mapa) -> geocodificacion inversa automatica -> el usuario
 * revisa/corrige la direccion -> confirmar.
 */
@Injectable()
export class LocationPickerStore {
  readonly #config = inject(DELIVERY_LOCATION_CONFIG);
  readonly #geolocation = inject(GeolocationService);
  readonly #baseUrl = inject(API_BASE_URL);

  readonly point = signal<GeoPoint | null>(null);
  readonly source = signal<DeliveryLocation['source'] | null>(null);
  readonly accuracyM = signal<number | null>(null);
  readonly locating = signal(false);
  /** Precision de la mejor lectura mientras se busca la ubicacion (para mostrar progreso). */
  readonly locatingAccuracyM = signal<number | null>(null);
  /** Zona estimada demasiado imprecisa para fijar un pin (ej. ubicacion por IP en una PC). */
  readonly coarseArea = signal<GeoFix | null>(null);
  readonly #restored = signal<{ key: string; address: string } | null>(null);
  readonly geolocationError = signal<string | null>(null);
  readonly reference = signal('');
  /** Se activa al intentar confirmar: a partir de ahi se muestran los errores de validacion. */
  readonly submitted = signal(false);

  readonly addressResource = httpResource<ReverseGeocodeResponse>(() => {
    const point = this.point();
    return point ? reverseGeocodeRequest(this.#baseUrl, point) : undefined;
  });

  readonly addressStatus = computed<AddressStatus>(() => {
    if (!this.point()) return 'idle';
    const resource = this.addressResource;
    if (resource.isLoading()) return 'loading';
    if (resource.error()) return 'error';
    if (!resource.hasValue()) return 'idle';
    return resource.value().found ? 'found' : 'not-found';
  });

  /** Texto encontrado por geocodificacion inversa ('' si no hay). */
  readonly #geocodedAddress = computed(() => {
    const resource = this.addressResource;
    if (!resource.hasValue()) return '';
    const value = resource.value();
    return value.found ? value.address.formatted : '';
  });

  /** Texto de direccion editable: se rellena con el resultado y el usuario puede corregirlo. */
  readonly addressText = linkedSignal(() => this.#restoredAddress() ?? this.#geocodedAddress());

  readonly isApproximate = computed(() => {
    const accuracy = this.accuracyM();
    return (
      this.source() === 'gps' && accuracy !== null && accuracy > this.#config.approximateAccuracyM
    );
  });

  readonly addressError = computed<string | null>(() => {
    if (!this.point() || this.addressStatus() === 'loading') return null;
    const length = sanitizeUserText(this.addressText(), ADDRESS_MAX_LENGTH).length;
    if (length >= this.#config.addressMinLength) return null;
    return length === 0
      ? 'Escribe tu dirección para que el repartidor pueda encontrarte.'
      : `La dirección es demasiado corta (mínimo ${this.#config.addressMinLength} caracteres).`;
  });

  readonly canConfirm = computed(
    () => this.point() !== null && this.addressStatus() !== 'loading' && !this.locating(),
  );

  readonly addressMaxLength = ADDRESS_MAX_LENGTH;
  readonly referenceMaxLength = REFERENCE_MAX_LENGTH;

  /** Si se reabre con una ubicacion ya confirmada, se respeta la direccion que el usuario dejo. */
  #restoredAddress(): string | null {
    const restored = this.#restored();
    const point = this.point();
    return restored && point && restored.key === formatCoordinates(point) ? restored.address : null;
  }

  restore(location: DeliveryLocation): void {
    this.#restored.set({ key: formatCoordinates(location.point), address: location.address });
    this.point.set(location.point);
    this.source.set(location.source);
    this.accuracyM.set(location.accuracyM);
    this.reference.set(location.reference);
  }

  async locate(): Promise<void> {
    const { desiredAccuracyM, locateTimeoutMs, coarseAccuracyM } = this.#config;
    this.locating.set(true);
    this.locatingAccuracyM.set(null);
    this.geolocationError.set(null);
    this.coarseArea.set(null);
    try {
      const fix = await this.#geolocation.locate({
        desiredAccuracyM,
        maxWaitMs: locateTimeoutMs,
        onProgress: (progress) => this.locatingAccuracyM.set(progress.accuracyM),
      });
      if (fix.accuracyM > coarseAccuracyM) {
        // No inventamos un punto exacto: se muestra la zona y el usuario toca su ubicacion.
        this.point.set(null);
        this.coarseArea.set(fix);
      } else {
        this.#setPoint(fix.point, 'gps', fix.accuracyM);
      }
    } catch (error) {
      this.geolocationError.set(
        error instanceof GeolocationError
          ? error.message
          : 'No pudimos obtener tu ubicación. Marca tu ubicación tocando el mapa.',
      );
    } finally {
      this.locating.set(false);
      this.locatingAccuracyM.set(null);
    }
  }

  /** Punto elegido o ajustado a mano en el mapa. */
  setManualPoint(point: GeoPoint): void {
    this.#setPoint(point, 'manual', null);
    this.geolocationError.set(null);
    this.coarseArea.set(null);
  }

  retryAddress(): void {
    this.addressResource.reload();
  }

  clear(): void {
    this.point.set(null);
    this.coarseArea.set(null);
    this.source.set(null);
    this.accuracyM.set(null);
    this.geolocationError.set(null);
    this.reference.set('');
    this.submitted.set(false);
    this.#restored.set(null);
  }

  /** Valida y devuelve la ubicacion lista para el pedido, o null si falta algo. */
  confirm(): DeliveryLocation | null {
    this.submitted.set(true);
    const point = this.point();
    const source = this.source();
    if (!point || !source || !this.canConfirm() || this.addressError()) return null;

    return {
      point,
      source,
      accuracyM: this.accuracyM(),
      address: sanitizeUserText(this.addressText(), ADDRESS_MAX_LENGTH),
      reference: sanitizeUserText(this.reference(), REFERENCE_MAX_LENGTH),
    };
  }

  #setPoint(point: GeoPoint, source: DeliveryLocation['source'], accuracyM: number | null): void {
    this.#restored.set(null);
    this.point.set(point);
    this.source.set(source);
    this.accuracyM.set(accuracyM);
  }
}
