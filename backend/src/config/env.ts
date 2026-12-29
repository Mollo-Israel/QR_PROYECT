import { z } from 'zod';

/**
 * Esquema unico de variables de entorno. Toda la configuracion del proceso
 * pasa por aqui: si falta algo o es invalido, la app no arranca (fail fast).
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:4200')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),

  // Base de datos SQLite (archivo). En Docker vive en un volumen: /app/data/app.db
  DATABASE_PATH: z.string().min(1).default('data/app.db'),

  // Geocodificacion inversa (coordenadas -> direccion). Proveedor por defecto: Nominatim (OpenStreetMap).
  GEOCODING_BASE_URL: z.url().default('https://nominatim.openstreetmap.org'),
  // Nominatim exige identificar la aplicacion con un User-Agent propio.
  GEOCODING_USER_AGENT: z.string().min(3).default('QR_PROYECT/0.1 (demo)'),
  // Email de contacto opcional que Nominatim recomienda enviar (parametro "email").
  GEOCODING_EMAIL: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.email().optional(),
  ),
  GEOCODING_LANGUAGE: z.string().min(2).default('es'),
  GEOCODING_TIMEOUT_MS: z.coerce.number().int().positive().default(6000),
  GEOCODING_CACHE_TTL_MS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(24 * 60 * 60 * 1000),
});

export type Env = Readonly<z.infer<typeof envSchema>>;

export class InvalidEnvError extends Error {
  constructor(details: string) {
    super(`Variables de entorno invalidas:\n${details}`);
    this.name = 'InvalidEnvError';
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new InvalidEnvError(z.prettifyError(result.error));
  }
  return Object.freeze(result.data);
}
