import { pino } from 'pino';

import { createApp } from '../app.js';
import { loadEnv } from '../config/env.js';

/** Crea la app con entorno de test y logger silencioso. */
export function createTestApp(overrides: NodeJS.ProcessEnv = {}) {
  const env = loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ...overrides });
  return createApp({ env, logger: pino({ level: 'silent' }) });
}
