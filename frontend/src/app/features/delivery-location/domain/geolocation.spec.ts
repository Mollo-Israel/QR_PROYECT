import { GeolocationError, watchBestPosition, type GeolocationEnvironment } from './geolocation';

const OPTIONS = { desiredAccuracyM: 30, maxWaitMs: 1000 };

function position(lat: number, lng: number, accuracy: number) {
  return { coords: { latitude: lat, longitude: lng, accuracy } } as GeolocationPosition;
}

/** Geolocation falsa: entrega las lecturas indicadas (o un error) de forma asincrona. */
function fakeGeolocation(readings: GeolocationPosition[], errorCode?: number) {
  const clearWatch = vi.fn();
  const geolocation: Partial<Geolocation> = {
    watchPosition: (ok, fail) => {
      readings.forEach((reading, i) => setTimeout(() => ok(reading), i * 10));
      if (errorCode !== undefined) {
        setTimeout(
          () => fail?.({ code: errorCode } as GeolocationPositionError),
          readings.length * 10,
        );
      }
      return 7;
    },
    clearWatch,
  };
  return { clearWatch, env: { geolocation, isSecureContext: true } as GeolocationEnvironment };
}

describe('watchBestPosition', () => {
  it('detiene el GPS inmediatamente al cancelar la búsqueda', async () => {
    const { env, clearWatch } = fakeGeolocation([]);
    const request = new AbortController();
    const pending = watchBestPosition({ ...OPTIONS, signal: request.signal }, env);
    request.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it('se detiene en cuanto alcanza la precision deseada', async () => {
    const { env, clearWatch } = fakeGeolocation([
      position(-17.36, -66.18, 50_000), // primera lectura por IP
      position(-17.3935, -66.157, 12), // GPS
      position(-17.4, -66.2, 5),
    ]);
    const progress: number[] = [];

    const fix = await watchBestPosition(
      { ...OPTIONS, onProgress: (f) => progress.push(f.accuracyM) },
      env,
    );

    expect(fix).toEqual({ point: { lat: -17.3935, lng: -66.157 }, accuracyM: 12 });
    expect(progress).toEqual([50_000, 12]);
    expect(clearWatch).toHaveBeenCalledWith(7);
  });

  it('al agotar el tiempo devuelve la lectura mas precisa obtenida', async () => {
    const { env } = fakeGeolocation([
      position(1, 1, 900),
      position(2, 2, 400),
      position(3, 3, 700),
    ]);

    const fix = await watchBestPosition({ desiredAccuracyM: 10, maxWaitMs: 100 }, env);

    expect(fix.accuracyM).toBe(400);
  });

  it('si falla despues de una lectura, usa la mejor lectura', async () => {
    const { env } = fakeGeolocation([position(1, 1, 300)], 2);

    await expect(watchBestPosition(OPTIONS, env)).resolves.toMatchObject({ accuracyM: 300 });
  });

  it.each([
    [1, 'PERMISSION_DENIED'],
    [2, 'POSITION_UNAVAILABLE'],
    [3, 'TIMEOUT'],
  ])('sin lecturas traduce el error nativo %i a %s', async (nativeCode, code) => {
    const { env } = fakeGeolocation([], nativeCode);
    await expect(watchBestPosition(OPTIONS, env)).rejects.toMatchObject({ code });
  });

  it('rechaza en contextos no seguros (http)', async () => {
    const { env } = fakeGeolocation([position(1, 1, 5)]);
    const error = await watchBestPosition(OPTIONS, { ...env, isSecureContext: false }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(GeolocationError);
    expect(error).toMatchObject({ code: 'INSECURE_CONTEXT' });
  });

  it('rechaza si el navegador no soporta geolocalizacion', async () => {
    await expect(
      watchBestPosition(OPTIONS, { geolocation: undefined, isSecureContext: true }),
    ).rejects.toMatchObject({ code: 'UNSUPPORTED' });
  });
});
