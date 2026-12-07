import { describe, expect, it } from 'vitest';

import { InvalidEnvError, loadEnv } from './env.js';

describe('loadEnv', () => {
  it('aplica valores por defecto', () => {
    const env = loadEnv({});
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      CORS_ORIGINS: ['http://localhost:4200'],
      TRUST_PROXY: 0,
    });
  });

  it('convierte tipos y separa los origenes CORS', () => {
    const env = loadEnv({
      PORT: '8080',
      CORS_ORIGINS: 'http://a.com, http://b.com,',
      TRUST_PROXY: '1',
    });
    expect(env.PORT).toBe(8080);
    expect(env.CORS_ORIGINS).toEqual(['http://a.com', 'http://b.com']);
    expect(env.TRUST_PROXY).toBe(1);
  });

  it('falla si una variable es invalida', () => {
    expect(() => loadEnv({ PORT: 'no-es-un-numero' })).toThrow(InvalidEnvError);
    expect(() => loadEnv({ NODE_ENV: 'staging' })).toThrow(InvalidEnvError);
  });

  it('devuelve un objeto inmutable', () => {
    expect(Object.isFrozen(loadEnv({}))).toBe(true);
  });
});
