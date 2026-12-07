import { pino } from 'pino';

import { createApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { IN_MEMORY, openDatabase, type Database } from '../db/database.js';
import type { ReverseGeocoder } from '../modules/geocoding/geocoding.types.js';

interface TestAppOptions {
  env?: NodeJS.ProcessEnv;
  geocoder?: ReverseGeocoder;
  /** Por defecto, una base SQLite en memoria nueva para cada app. */
  db?: Database;
}

/** Geocodificador falso: los tests nunca salen a internet. */
export const notFoundGeocoder: ReverseGeocoder = {
  reverse: () => Promise.resolve({ found: false, provider: 'fake' }),
};

/** Crea la app con entorno de test, logger silencioso y dependencias externas falsas. */
export function createTestApp({
  env = {},
  geocoder = notFoundGeocoder,
  db = openDatabase(IN_MEMORY),
}: TestAppOptions = {}) {
  const testEnv = loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ...env });
  return createApp({ env: testEnv, logger: pino({ level: 'silent' }), db, geocoder });
}
