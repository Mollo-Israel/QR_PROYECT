import { GeolocationError, getCurrentPosition, type GeolocationEnvironment } from './geolocation';

function envWith(geolocation: Partial<Geolocation> | undefined, isSecureContext = true) {
  return { geolocation, isSecureContext } as GeolocationEnvironment;
}

function failingWith(code: number): Partial<Geolocation> {
  return {
    getCurrentPosition: (_ok, fail) => fail?.({ code } as GeolocationPositionError),
  };
}

describe('getCurrentPosition', () => {
  it('resuelve con el punto y la precision redondeada', async () => {
    const geolocation: Partial<Geolocation> = {
      getCurrentPosition: (ok) =>
        ok({
          coords: { latitude: -17.39, longitude: -66.15, accuracy: 12.7 },
        } as GeolocationPosition),
    };

    await expect(getCurrentPosition({}, envWith(geolocation))).resolves.toEqual({
      point: { lat: -17.39, lng: -66.15 },
      accuracyM: 13,
    });
  });

  it.each([
    [1, 'PERMISSION_DENIED'],
    [2, 'POSITION_UNAVAILABLE'],
    [3, 'TIMEOUT'],
  ])('traduce el error nativo %i a %s', async (nativeCode, code) => {
    await expect(getCurrentPosition({}, envWith(failingWith(nativeCode)))).rejects.toMatchObject({
      code,
    });
  });

  it('rechaza en contextos no seguros (http) sin llamar al navegador', async () => {
    const error = await getCurrentPosition({}, envWith(failingWith(1), false)).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(GeolocationError);
    expect(error).toMatchObject({ code: 'INSECURE_CONTEXT' });
  });

  it('rechaza si el navegador no soporta geolocalizacion', async () => {
    await expect(getCurrentPosition({}, envWith(undefined))).rejects.toMatchObject({
      code: 'UNSUPPORTED',
    });
  });
});
