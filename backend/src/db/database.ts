import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { MIGRATIONS } from './migrations.js';

export type Database = DatabaseSync;

export const IN_MEMORY = ':memory:';

/**
 * Abre la base SQLite (modulo nativo de Node, sin dependencias) y aplica migraciones pendientes.
 * Usa ':memory:' en tests.
 */
export function openDatabase(path: string, migrations: readonly string[] = MIGRATIONS): Database {
  if (path !== IN_MEMORY) mkdirSync(dirname(path), { recursive: true });

  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  migrate(db, migrations);
  return db;
}

export function migrate(db: Database, migrations: readonly string[]): void {
  const { user_version: current } = db.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };

  migrations.slice(current).forEach((sql, index) => {
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${current + index + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });
}
