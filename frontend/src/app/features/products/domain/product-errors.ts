import { ApiError } from '../../../core/http/api-error';

export type ProductField = 'name' | 'quantity' | 'code';

export interface ProductSaveError {
  /** Errores por campo devueltos por el backend (400). */
  fields: Partial<Record<ProductField, string>>;
  /** Producto que ya usa el codigo (409). */
  existingProduct: { id: number; name: string } | null;
  /** Mensaje general cuando el error no es de un campo concreto. */
  message: string | null;
}

const FIELDS: readonly ProductField[] = ['name', 'quantity', 'code'];

/** Traduce el error de la API al formulario: que campo marcar y con que mensaje. */
export function toProductSaveError(error: unknown): ProductSaveError {
  const result: ProductSaveError = { fields: {}, existingProduct: null, message: null };

  if (!(error instanceof ApiError)) {
    result.message = 'Ocurrió un error inesperado. Inténtalo de nuevo.';
    return result;
  }

  if (error.code === 'CODE_ALREADY_EXISTS') {
    result.fields.code = error.message;
    const details = error.details as { existingProduct?: { id: number; name: string } } | undefined;
    result.existingProduct = details?.existingProduct ?? null;
    return result;
  }

  if (error.code === 'VALIDATION_ERROR') {
    const fieldErrors =
      (error.details as { fieldErrors?: Record<string, string[] | undefined> } | undefined)
        ?.fieldErrors ?? {};
    for (const field of FIELDS) {
      const message = fieldErrors[field]?.[0];
      if (message) result.fields[field] = message;
    }
    if (Object.keys(result.fields).length > 0) return result;
  }

  result.message = error.message;
  return result;
}
