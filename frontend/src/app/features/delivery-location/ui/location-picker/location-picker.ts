import { ChangeDetectionStrategy, Component, inject, input, OnInit, output } from '@angular/core';

import { LocationPickerStore } from '../../location-picker.store';
import { buildGoogleMapsLink, formatCoordinates } from '../../domain/geo';
import type { DeliveryLocation } from '../../domain/location-message';
import { LocationMap } from '../location-map/location-map';

/**
 * Selector de ubicacion de entrega (componente autonomo y reutilizable).
 *
 * - "Usar mi ubicación actual": GPS del dispositivo.
 * - Tocar el mapa / arrastrar el pin: ubicacion manual.
 * - "Limpiar": quita la ubicacion fijada.
 * - La direccion se completa sola (geocodificacion inversa) y el usuario puede corregirla.
 */
@Component({
  selector: 'app-location-picker',
  imports: [LocationMap],
  templateUrl: './location-picker.html',
  styleUrl: './location-picker.scss',
  providers: [LocationPickerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPicker implements OnInit {
  /** Ubicacion confirmada previamente (para editarla). */
  readonly initial = input<DeliveryLocation | null>(null);
  readonly confirmed = output<DeliveryLocation>();
  readonly cancelled = output();

  protected readonly store = inject(LocationPickerStore);
  protected readonly formatCoordinates = formatCoordinates;
  protected readonly buildGoogleMapsLink = buildGoogleMapsLink;

  protected formatDistance(meters: number): string {
    return meters >= 1000 ? `${Math.round(meters / 1000)} km` : `${meters} m`;
  }

  ngOnInit(): void {
    const initial = this.initial();
    if (initial) this.store.restore(initial);
  }

  protected onAddressInput(event: Event): void {
    this.store.addressText.set((event.target as HTMLTextAreaElement).value);
  }

  protected onReferenceInput(event: Event): void {
    this.store.reference.set((event.target as HTMLInputElement).value);
  }

  protected confirm(): void {
    const location = this.store.confirm();
    if (location) this.confirmed.emit(location);
  }
}
