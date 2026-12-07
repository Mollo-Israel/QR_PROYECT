import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { apiErrorInterceptor } from '../../core/http/api-error.interceptor';
import { GeolocationService } from './data-access/geolocation.service';
import { GeolocationError, type GeoFix } from './domain/geolocation';
import { LocationPickerStore } from './location-picker.store';

const POINT = { lat: -17.3935, lng: -66.157 };
const REVERSE_URL = '/api/v1/geocoding/reverse?lat=-17.393500&lng=-66.157000';

describe('LocationPickerStore', () => {
  let store: LocationPickerStore;
  let http: HttpTestingController;
  let geolocation: { locate: ReturnType<typeof vi.fn<() => Promise<GeoFix>>> };

  beforeEach(() => {
    geolocation = { locate: vi.fn<() => Promise<GeoFix>>() };
    TestBed.configureTestingModule({
      providers: [
        LocationPickerStore,
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: GeolocationService, useValue: geolocation },
      ],
    });
    store = TestBed.inject(LocationPickerStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Ejecuta efectos/recursos pendientes y devuelve la peticion de geocodificacion. */
  function expectReverseRequest() {
    TestBed.tick();
    return http.expectOne(REVERSE_URL);
  }

  it('fija la ubicacion GPS y rellena la direccion encontrada', async () => {
    geolocation.locate.mockResolvedValue({ point: POINT, accuracyM: 12 });

    await store.locate();
    expect(store.source()).toBe('gps');
    expect(store.addressStatus()).toBe('loading');
    expect(store.canConfirm()).toBe(false);

    expectReverseRequest().flush({
      found: true,
      provider: 'nominatim',
      address: { formatted: 'Plaza 14 de Septiembre, Cochabamba', displayName: '...' },
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(store.addressStatus()).toBe('found');
    expect(store.addressText()).toBe('Plaza 14 de Septiembre, Cochabamba');
    expect(store.confirm()).toEqual({
      point: POINT,
      source: 'gps',
      accuracyM: 12,
      address: 'Plaza 14 de Septiembre, Cochabamba',
      reference: '',
    });
  });

  it('muestra el mensaje de error de geolocalizacion sin fijar punto', async () => {
    geolocation.locate.mockRejectedValue(new GeolocationError('PERMISSION_DENIED'));

    await store.locate();

    expect(store.point()).toBeNull();
    expect(store.geolocationError()).toContain('No diste permiso');
    expect(store.locating()).toBe(false);
  });

  it('exige escribir la direccion si la geocodificacion no la encuentra', async () => {
    store.setManualPoint(POINT);
    expectReverseRequest().flush({ found: false, provider: 'nominatim' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(store.addressStatus()).toBe('not-found');
    expect(store.confirm()).toBeNull();
    expect(store.submitted()).toBe(true);
    expect(store.addressError()).toContain('Escribe tu dirección');

    store.addressText.set('Calle Falsa 123');
    expect(store.confirm()).toMatchObject({ address: 'Calle Falsa 123', source: 'manual' });
  });

  it('permite continuar escribiendo la direccion si el servicio falla', async () => {
    store.setManualPoint(POINT);
    expectReverseRequest().flush(
      { error: { code: 'GEOCODING_UNAVAILABLE', message: 'No disponible' } },
      { status: 502, statusText: 'Bad Gateway' },
    );
    await TestBed.inject(ApplicationRef).whenStable();

    expect(store.addressStatus()).toBe('error');
    store.addressText.set('Av. Siempre Viva 742');
    expect(store.confirm()).not.toBeNull();
  });

  it('con precision muy baja (ej. por IP) NO fija pin: muestra la zona para marcar a mano', async () => {
    geolocation.locate.mockResolvedValue({ point: POINT, accuracyM: 50_000 });

    await store.locate();
    TestBed.tick();

    expect(store.point()).toBeNull();
    expect(store.coarseArea()).toEqual({ point: POINT, accuracyM: 50_000 });
    expect(store.canConfirm()).toBe(false);

    store.setManualPoint({ lat: -17.4, lng: -66.16 });
    expect(store.coarseArea()).toBeNull();
    expect(store.source()).toBe('manual');
    TestBed.tick();
    http
      .expectOne('/api/v1/geocoding/reverse?lat=-17.400000&lng=-66.160000')
      .flush({ found: false, provider: 'x' });
  });

  it('marca como aproximada una ubicacion GPS poco precisa', async () => {
    geolocation.locate.mockResolvedValue({ point: POINT, accuracyM: 800 });

    await store.locate();
    expectReverseRequest().flush({ found: false, provider: 'x' });

    expect(store.isApproximate()).toBe(true);
  });

  it('limpia toda la ubicacion', async () => {
    store.setManualPoint(POINT);
    store.reference.set('Porton negro');
    expectReverseRequest().flush({ found: false, provider: 'x' });
    await TestBed.inject(ApplicationRef).whenStable();

    store.clear();

    expect(store.point()).toBeNull();
    expect(store.reference()).toBe('');
    expect(store.addressStatus()).toBe('idle');
    expect(store.canConfirm()).toBe(false);
  });

  it('al restaurar respeta la direccion que el usuario habia escrito', async () => {
    store.restore({
      point: POINT,
      source: 'manual',
      accuracyM: null,
      address: 'Mi casa, la del porton verde',
      reference: 'Esquina',
    });
    expectReverseRequest().flush({
      found: true,
      provider: 'x',
      address: { formatted: 'Otra direccion', displayName: 'Otra' },
    });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(store.addressText()).toBe('Mi casa, la del porton verde');
    expect(store.reference()).toBe('Esquina');
  });
});
