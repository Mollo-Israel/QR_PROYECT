import type { Database } from '../../db/database.js';
import type { CodeSource, CodeType } from './product-code.js';
import type { Product, ProductInput } from './product.types.js';

interface ProductRow {
  id: number;
  name: string;
  quantity: number;
  code: string;
  code_type: string;
  code_source: string;
  created_at: string;
  updated_at: string;
}

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  name: row.name,
  quantity: row.quantity,
  code: row.code,
  codeType: row.code_type as CodeType,
  codeSource: row.code_source as CodeSource,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** Escapa comodines de LIKE para buscar el texto literal del usuario. */
const likePattern = (search: string): string => `%${search.replace(/[\\%_]/g, '\\$&')}%`;

/** Acceso a datos de productos (SQL parametrizado, sin concatenar entradas del usuario). */
export class ProductsRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  list(search?: string): Product[] {
    const rows = search
      ? this.#db
          .prepare(
            `SELECT * FROM products
             WHERE name LIKE :pattern ESCAPE '\\' OR code LIKE :pattern ESCAPE '\\'
             ORDER BY updated_at DESC, id DESC`,
          )
          .all({ pattern: likePattern(search) })
      : this.#db.prepare('SELECT * FROM products ORDER BY updated_at DESC, id DESC').all();
    return (rows as unknown as ProductRow[]).map(toProduct);
  }

  findById(id: number): Product | undefined {
    const row = this.#db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    return row ? toProduct(row as unknown as ProductRow) : undefined;
  }

  findByCode(code: string): Product | undefined {
    const row = this.#db.prepare('SELECT * FROM products WHERE code = ?').get(code);
    return row ? toProduct(row as unknown as ProductRow) : undefined;
  }

  create(input: ProductInput, now: string): Product {
    const { lastInsertRowid } = this.#db
      .prepare(
        `INSERT INTO products (name, quantity, code, code_type, code_source, created_at, updated_at)
         VALUES (:name, :quantity, :code, :codeType, :codeSource, :now, :now)`,
      )
      .run({ ...input, now });
    // La fila acaba de insertarse: existe.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    return this.findById(Number(lastInsertRowid))!;
  }

  update(id: number, input: ProductInput, now: string): Product | undefined {
    const { changes } = this.#db
      .prepare(
        `UPDATE products
         SET name = :name, quantity = :quantity, code = :code, code_type = :codeType,
             code_source = :codeSource, updated_at = :now
         WHERE id = :id`,
      )
      .run({ ...input, now, id });
    return Number(changes) > 0 ? this.findById(id) : undefined;
  }

  delete(id: number): boolean {
    const { changes } = this.#db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return Number(changes) > 0;
  }
}
