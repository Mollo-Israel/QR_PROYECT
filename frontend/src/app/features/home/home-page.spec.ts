import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { apiErrorInterceptor } from '../../core/http/api-error.interceptor';
import { HomePage } from './home-page';

describe('HomePage', () => {
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  /** Crea el componente y ejecuta los efectos para que httpResource lance la peticion. */
  function render() {
    const fixture = TestBed.createComponent(HomePage);
    TestBed.tick();
    return fixture;
  }

  it('muestra el estado cuando la API responde', async () => {
    const fixture = render();
    httpTesting
      .expectOne('/api/v1/health')
      .flush({ status: 'ok', uptime: 42, timestamp: '2026-01-01T00:00:00.000Z' });
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('API operativa');
    expect(text).toContain('42 s');
  });

  it('muestra el error normalizado cuando la API falla', async () => {
    const fixture = render();
    httpTesting
      .expectOne('/api/v1/health')
      .flush(
        { error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } },
        { status: 500, statusText: 'Server Error' },
      );
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Sin conexion: Error interno del servidor',
    );
  });
});
