import { z } from 'zod';

import { CODE_SOURCES, CODE_TYPES, GENERATABLE_CODE_TYPES, validateCode } from './product-code.js';

export const MAX_QUANTITY = 1_000_000;

export const productInputSchema = z
  .object({
    name: z.string().trim().min(1, 'El nombre es obligatorio').max(120, 'Máximo 120 caracteres'),
    quantity: z.coerce
      .number()
      .int('La cantidad debe ser un número entero')
      .min(0, 'La cantidad no puede ser negativa')
      .max(MAX_QUANTITY, `La cantidad máxima es ${MAX_QUANTITY}`),
    code: z.string().trim().min(1, 'El código es obligatorio'),
    codeType: z.enum(CODE_TYPES),
    codeSource: z.enum(CODE_SOURCES),
  })
  .superRefine((input, ctx) => {
    const error = validateCode(input.codeType, input.code);
    if (error) ctx.addIssue({ code: 'custom', path: ['code'], message: error });
  });

export const productIdSchema = z.object({ id: z.coerce.number().int().positive() });

export const listProductsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
});

export const lookupQuerySchema = z.object({ code: z.string().trim().min(1).max(255) });

export const generateCodeQuerySchema = z.object({ type: z.enum(GENERATABLE_CODE_TYPES) });
