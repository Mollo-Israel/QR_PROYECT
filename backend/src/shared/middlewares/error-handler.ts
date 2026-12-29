import type { ErrorRequestHandler } from 'express';
import { ZodError, z } from 'zod';

import { AppError } from '../errors/app-error.js';
import type { ErrorResponse } from '../errors/error-response.js';

/** Errores de body-parser (JSON mal formado, payload demasiado grande...). */
function isHttpParserError(err: unknown): err is { status: number; type: string; message: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof err.status === 'number' &&
    'type' in err &&
    typeof err.type === 'string'
  );
}

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError(400, 'Los datos enviados no son válidos', {
      code: 'VALIDATION_ERROR',
      details: z.flattenError(err),
      cause: err,
    });
  }

  if (isHttpParserError(err) && err.status >= 400 && err.status < 500) {
    return new AppError(err.status, err.message, {
      code: 'BAD_REQUEST',
      cause: err,
    });
  }

  return new AppError(500, 'Error interno del servidor', {
    code: 'INTERNAL_ERROR',
    cause: err,
  });
}

/**
 * Manejador central de errores. Express 5 propaga automaticamente los errores
 * (incluidas promesas rechazadas) de handlers async hasta aqui.
 */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);

  // Los 4xx ya quedan registrados por pino-http al completar la peticion (nivel warn).
  if (appError.statusCode >= 500) {
    req.log.error({ err }, 'Error no controlado');
  }

  const requestId =
    typeof req.id === 'string' || typeof req.id === 'number' ? String(req.id) : undefined;

  const body: ErrorResponse = {
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details !== undefined && { details: appError.details }),
      ...(requestId !== undefined && { requestId }),
    },
  };

  res.status(appError.statusCode).json(body);
};
