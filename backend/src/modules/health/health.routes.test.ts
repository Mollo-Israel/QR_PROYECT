import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createTestApp } from '../../test/test-app.js';

describe('GET /api/v1/health', () => {
  it('responde 200 con el estado del servicio', async () => {
    const res = await request(createTestApp()).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      uptime: expect.any(Number) as number,
      timestamp: expect.any(String) as string,
    });
  });
});
