import { describe, expect, it } from 'vitest';

import { IN_MEMORY, migrate, openDatabase } from './database.js';

describe('database', () => {
  it('aplica todas las migraciones y registra la version', () => {
    const db = openDatabase(IN_MEMORY);
    const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(user_version).toBeGreaterThan(0);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'products'").get()).toBeTruthy();
  });

  it('solo aplica las migraciones nuevas', () => {
    const db = openDatabase(IN_MEMORY, ['CREATE TABLE a (x)']);
    migrate(db, ['CREATE TABLE a (x)', 'CREATE TABLE b (y)']);
    const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(user_version).toBe(2);
  });

  it('revierte una migracion que falla', () => {
    const db = openDatabase(IN_MEMORY, []);
    expect(() => {
      migrate(db, ['CREATE TABLE ok (x); SELECT * FROM no_existe;']);
    }).toThrow();
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'ok'").get()).toBeUndefined();
  });
});
