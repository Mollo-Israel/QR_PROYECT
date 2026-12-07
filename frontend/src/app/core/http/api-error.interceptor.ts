import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { ApiError, isApiErrorBody } from './api-error';

/** Convierte cualquier HttpErrorResponse en un ApiError con forma conocida. */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);

      if (isApiErrorBody(error.error)) {
        const { code, message, details, requestId } = error.error.error;
        return throwError(() => new ApiError(error.status, code, message, details, requestId));
      }

      const message =
        error.status === 0
          ? 'No se pudo conectar con el servidor'
          : `Error inesperado (${error.status})`;
      const code = error.status === 0 ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR';
      return throwError(() => new ApiError(error.status, code, message));
    }),
  );
