import { randomInt } from 'node:crypto';

/** Formatos soportados: los que el lector reconoce y el frontend sabe dibujar. */
export const CODE_TYPES = [
  'QR_CODE',
  'EAN_13',
  'EAN_8',
  'UPC_A',
  'UPC_E',
  'CODE_128',
  'CODE_39',
  'ITF',
  'CODABAR',
] as const;
export type CodeType = (typeof CODE_TYPES)[number];

/** Tipos que el sistema puede generar (uno por tipo de registro: QR o barras). */
export const GENERATABLE_CODE_TYPES = ['QR_CODE', 'EAN_13'] as const;
export type GeneratableCodeType = (typeof GENERATABLE_CODE_TYPES)[number];

/** Como se obtuvo el codigo. */
export const CODE_SOURCES = ['SCANNED', 'GENERATED', 'MANUAL'] as const;
export type CodeSource = (typeof CODE_SOURCES)[number];

/** Prefijo GS1 "20": numeros de circulacion restringida, reservados para uso interno del comercio. */
export const INTERNAL_EAN_PREFIX = '20';
export const QR_PREFIX = 'QR-';
/** Base32 de Crockford: sin I, L, O, U (no se confunden con 1/0 al leerlos o dictarlos). */
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const QR_RANDOM_LENGTH = 10;

/** Digito verificador GS1 (EAN-8, EAN-13, UPC-A) para el cuerpo SIN el digito final. */
export function gtinCheckDigit(body: string): number {
  const sum = Array.from(body)
    .reverse()
    .reduce((acc, digit, index) => acc + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

function isValidGtin(code: string, length: number): boolean {
  if (!new RegExp(`^\\d{${length}}$`).test(code)) return false;
  return gtinCheckDigit(code.slice(0, -1)) === Number(code.at(-1));
}

const HAS_CONTROL_CHARS = /\p{Cc}/u;

/** Devuelve un mensaje de error si el codigo no es valido para su formato, o null. */
export function validateCode(type: CodeType, code: string): string | null {
  switch (type) {
    case 'QR_CODE':
      return code.length >= 1 && code.length <= 255 && !HAS_CONTROL_CHARS.test(code)
        ? null
        : 'El contenido del QR debe tener entre 1 y 255 caracteres imprimibles';
    case 'EAN_13':
      return isValidGtin(code, 13)
        ? null
        : 'EAN-13 inválido: 13 dígitos con dígito verificador correcto';
    case 'EAN_8':
      return isValidGtin(code, 8)
        ? null
        : 'EAN-8 inválido: 8 dígitos con dígito verificador correcto';
    case 'UPC_A':
      return isValidGtin(code, 12)
        ? null
        : 'UPC-A inválido: 12 dígitos con dígito verificador correcto';
    case 'UPC_E':
      return /^[01]\d{7}$/.test(code) ? null : 'UPC-E inválido: 8 dígitos que empiezan por 0 o 1';
    case 'CODE_128':
      return /^[\x20-\x7E]{1,80}$/.test(code)
        ? null
        : 'Code 128: hasta 80 caracteres ASCII imprimibles';
    case 'CODE_39':
      return /^[0-9A-Z\-. $/+%]{1,43}$/.test(code)
        ? null
        : 'Code 39: hasta 43 caracteres (A-Z, 0-9 y - . $ / + % espacio)';
    case 'ITF':
      return /^(\d\d){1,40}$/.test(code) ? null : 'ITF: cantidad par de dígitos (hasta 80)';
    case 'CODABAR':
      return /^[0-9A-D\-$:/.+]{1,60}$/i.test(code)
        ? null
        : 'Codabar: dígitos, A-D y los símbolos - $ : / . +';
  }
}

/** Genera un codigo nuevo: "QR-" + 10 alfanumericos, o un EAN-13 interno (prefijo 20). */
export function generateCode(
  type: GeneratableCodeType,
  random: (max: number) => number = randomInt,
): string {
  if (type === 'QR_CODE') {
    const chars = Array.from(
      { length: QR_RANDOM_LENGTH },
      () => CROCKFORD_ALPHABET[random(CROCKFORD_ALPHABET.length)],
    );
    return QR_PREFIX + chars.join('');
  }
  const body = INTERNAL_EAN_PREFIX + Array.from({ length: 10 }, () => random(10)).join('');
  return body + String(gtinCheckDigit(body));
}
