import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { ApiError } from './api-error';
import { apiErrorInterceptor } from './api-error.interceptor';

describe('apiErrorInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('mapea el contrato de error del backend a ApiError', async () => {
    const request = firstValueFrom(http.get('/api/v1/x'));
    httpTesting
      .expectOne('/api/v1/x')
      .flush(
        { error: { code: 'NOT_FOUND', message: 'No existe', requestId: 'r1' } },
        { status: 404, statusText: 'Not Found' },
      );

    await expect(request).rejects.toEqual(
      new ApiError(404, 'NOT_FOUND', 'No existe', undefined, 'r1'),
    );
  });

  it('mapea errores de red a NETWORK_ERROR', async () => {
    const request = firstValueFrom(http.get('/api/v1/x'));
    httpTesting.expectOne('/api/v1/x').error(new ProgressEvent('error'));

    await expect(request).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
