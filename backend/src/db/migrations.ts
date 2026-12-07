/**
 * Migraciones en orden. Cada entrada se aplica una sola vez (se registra en PRAGMA user_version).
 * NUNCA modifiques una migracion ya publicada: agrega una nueva al final.
 */
export const MIGRATIONS: readonly string[] = [
  // 1: productos
  `CREATE TABLE products (
     id          INTEGER PRIMARY KEY AUTOINCREMENT,
     name        TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
     quantity    INTEGER NOT NULL CHECK (quantity >= 0),
     code        TEXT    NOT NULL UNIQUE,
     code_type   TEXT    NOT NULL,
     code_source TEXT    NOT NULL CHECK (code_source IN ('SCANNED', 'GENERATED', 'MANUAL')),
     created_at  TEXT    NOT NULL,
     updated_at  TEXT    NOT NULL
   );
   CREATE INDEX idx_products_name ON products (name);`,
];
