import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createTestApp } from './test/test-app.js';

describe('app', () => {
  const app = createTestApp();

  it('devuelve 404 con el contrato de error para rutas inexistentes', async () => {
    const res = await request(app).get('/api/v1/no-existe');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Ruta no encontrada: GET /api/v1/no-existe',
        requestId: expect.any(String) as string,
      },
    });
  });

  it('devuelve 400 ante JSON mal formado', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"mal": json');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('genera x-request-id o respeta el recibido', async () => {
    const generated = await request(app).get('/api/v1/health');
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const propagated = await request(app).get('/api/v1/health').set('x-request-id', 'abc-123');
    expect(propagated.headers['x-request-id']).toBe('abc-123');
  });

  it('aplica cabeceras de seguridad y oculta x-powered-by', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('solo permite CORS a los origenes configurados', async () => {
    const allowed = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:4200');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:4200');

    const denied = await request(app).get('/api/v1/health').set('Origin', 'http://malicioso.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});
