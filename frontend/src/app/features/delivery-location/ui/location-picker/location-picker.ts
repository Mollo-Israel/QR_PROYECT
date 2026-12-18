import { ChangeDetectionStrategy, Component, inject, linkedSignal } from '@angular/core';

import { formatCoordinates } from '../../domain/geo';
import { LocationPickerStore } from '../../location-picker.store';
import { LocationMap } from '../location-map/location-map';

type CopyStatus = 'idle' | 'copying' | 'copied' | 'manual';

@Component({
  selector: 'app-location-picker',
  imports: [LocationMap],
  templateUrl: './location-picker.html',
  styleUrl: './location-picker.scss',
  providers: [LocationPickerStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationPicker {
  protected readonly store = inject(LocationPickerStore);
  protected readonly formatCoordinates = formatCoordinates;
  protected readonly copyStatus = linkedSignal<CopyStatus>(() => {
    this.store.selection();
    return 'idle';
  });

  protected async copyLink(field: HTMLInputElement): Promise<void> {
    const selection = this.store.selection();
    if (!selection || this.copyStatus() === 'copying') return;

    this.copyStatus.set('copying');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(this.store.link());
      } else {
        // En HTTP local algunos navegadores solo permiten copiar la selección activa.
        field.focus();
        field.select();
        if (!document.execCommand?.('copy')) {
          this.copyStatus.set('manual');
          return;
        }
      }
      if (this.store.selection() === selection) this.copyStatus.set('copied');
    } catch {
      if (this.store.selection() !== selection) return;
      field.focus();
      field.select();
      this.copyStatus.set('manual');
    }
  }
}
