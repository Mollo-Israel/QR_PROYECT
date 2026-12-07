/**
 * Normaliza texto libre del usuario para incrustarlo en el mensaje:
 * sin saltos de linea ni caracteres de control, espacios colapsados y longitud maxima.
 */
export function sanitizeUserText(value: string, maxLength: number): string {
  return value
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}
