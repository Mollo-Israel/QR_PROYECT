export interface AppErrorOptions extends ErrorOptions {
  code?: string;
  details?: unknown;
}

/**
 * Error de dominio/operacional con codigo HTTP. Lanza instancias de esta clase
 * desde servicios o controladores: el error handler las traduce a la respuesta.
 * Cualquier otro error se considera inesperado y se responde con 500.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details: unknown;

  constructor(statusCode: number, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = options.code ?? 'APP_ERROR';
    this.details = options.details;
  }

  static badRequest(message = 'Solicitud invalida', details?: unknown): AppError {
    return new AppError(400, message, { code: 'BAD_REQUEST', details });
  }

  static unauthorized(message = 'No autenticado'): AppError {
    return new AppError(401, message, { code: 'UNAUTHORIZED' });
  }

  static forbidden(message = 'Acceso denegado'): AppError {
    return new AppError(403, message, { code: 'FORBIDDEN' });
  }

  static notFound(message = 'Recurso no encontrado'): AppError {
    return new AppError(404, message, { code: 'NOT_FOUND' });
  }

  static conflict(message = 'Conflicto con el estado actual del recurso'): AppError {
    return new AppError(409, message, { code: 'CONFLICT' });
  }
}
