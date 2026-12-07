import express from 'express';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AppError } from '../errors/app-error.js';
import { errorHandler } from './error-handler.js';

function appThatThrows(error: unknown) {
  const app = express();
  app.use(pinoHttp({ logger: pino({ level: 'silent' }) }));
  app.get('/boom', () => {
    throw error;
  });
  app.get('/async-boom', async () => {
    await Promise.resolve();
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('traduce AppError a su codigo HTTP', async () => {
    const res = await request(appThatThrows(AppError.conflict('Ya existe'))).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      error: { code: 'CONFLICT', message: 'Ya existe' },
    });
  });

  it('traduce ZodError a 400 VALIDATION_ERROR con detalles', async () => {
    const result = z.object({ name: z.string() }).safeParse({ name: 1 });
    const res = await request(appThatThrows(result.error)).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        details: { fieldErrors: { name: expect.any(Array) as unknown } },
      },
    });
  });

  it('captura errores de handlers async (Express 5)', async () => {
    const res = await request(appThatThrows(AppError.notFound())).get('/async-boom');
    expect(res.status).toBe(404);
  });

  it('oculta el detalle de errores inesperados', async () => {
    const res = await request(appThatThrows(new Error('secreto interno'))).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' },
    });
    expect(JSON.stringify(res.body)).not.toContain('secreto interno');
  });
});
