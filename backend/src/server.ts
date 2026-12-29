import type { Server } from 'node:http';

import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { openDatabase } from './db/database.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const env = loadEnv();
const logger = createLogger(env);
const db = openDatabase(env.DATABASE_PATH);
logger.info({ path: env.DATABASE_PATH }, 'Base de datos lista');
const app = createApp({ env, logger, db });

const server: Server = app.listen(env.PORT, env.HOST, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'No se pudo iniciar el servidor');
    process.exit(1);
  }
  logger.info(`API escuchando en http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Apagando servidor de forma ordenada...');

  // Si alguna conexion no se cierra a tiempo, forzamos la salida.
  setTimeout(() => {
    logger.error('Tiempo de apagado agotado, forzando salida');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, 'Error al cerrar el servidor');
      process.exit(1);
    }
    db.close();
    logger.info('Servidor y base de datos cerrados');
    process.exit(0);
  });
  server.closeIdleConnections();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Promesa rechazada sin manejar');
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Excepcion no capturada');
  process.exit(1);
});
