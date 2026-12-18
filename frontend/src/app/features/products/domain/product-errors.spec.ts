import { describe, expect, it } from 'vitest';

import { ApiError } from '../../../core/http/api-error';
import { toProductSaveError } from './product-errors';

describe('toProductSaveError', () => {
  it('marca el campo codigo y el producto existente en un 409', () => {
    const error = new ApiError(409, 'CODE_ALREADY_EXISTS', 'El código ya está registrado', {
      existingProduct: { id: 3, name: 'Fresa' },
    });
    expect(toProductSaveError(error)).toEqual({
      fields: { code: 'El código ya está registrado' },
      existingProduct: { id: 3, name: 'Fresa' },
      message: null,
    });
  });

  it('asigna los errores de validacion a cada campo', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Datos inválidos', {
      fieldErrors: { name: ['El nombre es obligatorio'], code: ['EAN-13 inválido'] },
    });
    expect(toProductSaveError(error).fields).toEqual({
      name: 'El nombre es obligatorio',
      code: 'EAN-13 inválido',
    });
  });

  it('usa un mensaje general para otros errores', () => {
    const error = new ApiError(0, 'NETWORK_ERROR', 'No se pudo conectar con el servidor');
    expect(toProductSaveError(error).message).toBe('No se pudo conectar con el servidor');
    expect(toProductSaveError(new Error('x')).message).toMatch(/inesperado/);
  });
});
