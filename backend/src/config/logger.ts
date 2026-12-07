import { pino, type Logger } from 'pino';

import type { Env } from './env.js';

export function createLogger(env: Pick<Env, 'NODE_ENV' | 'LOG_LEVEL'>): Logger {
  const isDevelopment = env.NODE_ENV === 'development';

  return pino({
    level: env.LOG_LEVEL,
    base: { service: 'qr-backend' },
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
      censor: '[REDACTED]',
    },
    // En desarrollo, salida legible; en produccion, JSON estructurado (para agregadores de logs).
    ...(isDevelopment && {
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss',
          ignore: 'pid,hostname',
        },
      },
    }),
  });
}
