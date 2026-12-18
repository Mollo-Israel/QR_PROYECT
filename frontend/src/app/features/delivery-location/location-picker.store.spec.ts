import { TestBed } from '@angular/core/testing';

import { GeolocationService } from './data-access/geolocation.service';
import { GeolocationError, type GeoFix, type WatchPositionOptions } from './domain/geolocation';
import { LocationPickerStore } from './location-picker.store';

const POINT = { lat: -17.3935, lng: -66.157 };
const LINK = 'https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000';

describe('LocationPickerStore', () => {
  let store: LocationPickerStore;
  const locate = vi.fn<(options: WatchPositionOptions) => Promise<GeoFix>>();

  beforeEach(() => {
    locate.mockReset();
    TestBed.configureTestingModule({
      providers: [LocationPickerStore, { provide: GeolocationService, useValue: { locate } }],
    });
    store = TestBed.inject(LocationPickerStore);
  });

  it('genera y actualiza el enlace al elegir o mover el marcador sin consultar una dirección', () => {
    expect(store.link()).toBe('');
    store.setManualPoint(POINT);
    expect(store.link()).toBe(LINK);
    store.setManualPoint({ lat: 0, lng: 0 });
    expect(store.link()).toBe('https://www.google.com/maps/search/?api=1&query=0.000000,0.000000');
    store.clear();
    expect(store.link()).toBe('');
    expect(store.selection()).toBeNull();
  });

  it('genera el mismo enlace para el GPS y avisa si la lectura es aproximada', async () => {
    locate.mockResolvedValue({ point: POINT, accuracyM: 2500 });
    await store.locate();
    expect(store.link()).toBe(LINK);
    expect(store.approximate()).toBe(true);
    store.setManualPoint(POINT);
    expect(store.approximate()).toBe(false);
  });

  it('conserva el punto anterior si se deniega el permiso y permite limpiar el aviso', async () => {
    store.setManualPoint(POINT);
    locate.mockRejectedValue(new GeolocationError('PERMISSION_DENIED'));
    await store.locate();
    expect(store.error()).toContain('No diste permiso');
    expect(store.link()).toBe(LINK);
    store.clear();
    expect(store.error()).toBeNull();
  });

  it.each(['limpiar', 'elegir un punto'])(
    'ignora una lectura tardía después de %s',
    async (action) => {
      locate.mockResolvedValue({ point: { lat: 1, lng: 2 }, accuracyM: 10 });
      const pending = store.locate();
      expect(store.locating()).toBe(true);
      if (action === 'limpiar') store.clear();
      else store.setManualPoint(POINT);
      expect(locate.mock.calls[0][0].signal?.aborted).toBe(true);
      expect(store.locating()).toBe(false);
      await pending;
      expect(store.link()).toBe(action === 'limpiar' ? '' : LINK);
      expect(store.error()).toBeNull();
    },
  );
});
