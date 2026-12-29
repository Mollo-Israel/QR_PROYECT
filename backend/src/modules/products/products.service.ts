import { AppError } from '../../shared/errors/app-error.js';
import { generateCode, type GeneratableCodeType } from './product-code.js';
import type { Product, ProductInput } from './product.types.js';
import type { ProductsRepository } from './products.repository.js';

const MAX_GENERATION_ATTEMPTS = 5;

/** Reglas de negocio de productos: existencia y unicidad del codigo. */
export class ProductsService {
  readonly #repository: ProductsRepository;
  readonly #now: () => string;

  constructor(repository: ProductsRepository, now: () => string = () => new Date().toISOString()) {
    this.#repository = repository;
    this.#now = now;
  }

  list(search?: string): Product[] {
    return this.#repository.list(search);
  }

  get(id: number): Product {
    const product = this.#repository.findById(id);
    if (!product) throw AppError.notFound(`No existe el producto ${id}`);
    return product;
  }

  /** Producto con exactamente este codigo (validacion "ya esta registrado?" al escanear). */
  findByCode(code: string): Product | undefined {
    return this.#repository.findByCode(code);
  }

  create(input: ProductInput): Product {
    this.#assertCodeAvailable(input.code);
    return this.#repository.create(input, this.#now());
  }

  update(id: number, input: ProductInput): Product {
    this.#assertCodeAvailable(input.code, id);
    const updated = this.#repository.update(id, input, this.#now());
    if (!updated) throw AppError.notFound(`No existe el producto ${String(id)}`);
    return updated;
  }

  remove(id: number): void {
    if (!this.#repository.delete(id)) throw AppError.notFound(`No existe el producto ${id}`);
  }

  /** Genera un codigo que todavia no esta registrado. */
  generateCode(type: GeneratableCodeType): { code: string; codeType: GeneratableCodeType } {
    for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
      const code = generateCode(type);
      if (!this.#repository.findByCode(code)) return { code, codeType: type };
    }
    throw new AppError(503, 'No se pudo generar un código único, intenta de nuevo', {
      code: 'CODE_GENERATION_FAILED',
    });
  }

  #assertCodeAvailable(code: string, ownId?: number): void {
    const existing = this.#repository.findByCode(code);
    if (existing && existing.id !== ownId) {
      throw new AppError(409, `El código ya está registrado en el producto «${existing.name}»`, {
        code: 'CODE_ALREADY_EXISTS',
        details: { existingProduct: { id: existing.id, name: existing.name } },
      });
    }
  }
}
