/** Modelo de producto: espejo del contrato de /api/v1/products (backend/src/modules/products). */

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

/** Como se obtuvo el codigo: leido con la camara, generado por el sistema o escrito a mano. */
export type CodeSource = 'SCANNED' | 'GENERATED' | 'MANUAL';

export interface Product {
  id: number;
  name: string;
  quantity: number;
  code: string;
  codeType: CodeType;
  codeSource: CodeSource;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Pick<Product, 'name' | 'quantity' | 'code' | 'codeType' | 'codeSource'>;

export const CODE_TYPE_LABELS: Record<CodeType, string> = {
  QR_CODE: 'QR',
  EAN_13: 'EAN-13',
  EAN_8: 'EAN-8',
  UPC_A: 'UPC-A',
  UPC_E: 'UPC-E',
  CODE_128: 'Code 128',
  CODE_39: 'Code 39',
  ITF: 'ITF',
  CODABAR: 'Codabar',
};

export const CODE_SOURCE_LABELS: Record<CodeSource, string> = {
  SCANNED: 'Escaneado',
  GENERATED: 'Generado',
  MANUAL: 'Manual',
};

/** Formatos del lector (BarcodeDetector) que acepta el sistema. */
const DETECTOR_FORMATS: Record<string, CodeType> = {
  qr_code: 'QR_CODE',
  ean_13: 'EAN_13',
  ean_8: 'EAN_8',
  upc_a: 'UPC_A',
  upc_e: 'UPC_E',
  code_128: 'CODE_128',
  code_39: 'CODE_39',
  itf: 'ITF',
  codabar: 'CODABAR',
};

export const SCANNABLE_FORMATS = Object.keys(DETECTOR_FORMATS);

/** Traduce el formato que reporta el lector; null si el sistema no lo admite. */
export function codeTypeFromDetectorFormat(format: string): CodeType | null {
  return DETECTOR_FORMATS[format] ?? null;
}

/** Codigo leido o escrito, listo para buscarlo y guardarlo. */
export interface CodeCapture {
  code: string;
  codeType: CodeType;
  codeSource: CodeSource;
}

/** Digito verificador GS1 (EAN-8, EAN-13, UPC-A) para el cuerpo SIN el digito final. */
function gtinCheckDigit(body: string): number {
  const sum = Array.from(body)
    .reverse()
    .reduce((acc, digit, index) => acc + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

function isValidGtin(code: string): boolean {
  return gtinCheckDigit(code.slice(0, -1)) === Number(code.at(-1));
}

/**
 * Forma canonica de un codigo: tal como esta impreso en la etiqueta. Los lectores entregan
 * un UPC-A (12 digitos) como EAN-13 con un 0 delante; ese 0 no esta impreso, asi que se
 * quita y se guarda como UPC-A. Asi el mismo producto coincide siempre, se escanee o se
 * escriba, y el numero guardado es el mismo que ve la persona.
 */
export function normalizeCapture(capture: CodeCapture): CodeCapture {
  const code = capture.code.trim();
  if (capture.codeType === 'EAN_13' && /^0\d{12}$/.test(code)) {
    return { ...capture, code: code.slice(1), codeType: 'UPC_A' };
  }
  return { ...capture, code };
}

export type ManualCodeResult = { ok: true; capture: CodeCapture } | { ok: false; error: string };

/**
 * Interpreta un codigo escrito a mano (el numero impreso bajo las barras o el texto de un QR).
 * 8, 12 o 13 digitos se tratan como EAN/UPC y se verifica su digito de control.
 */
export function parseManualCode(raw: string): ManualCodeResult {
  const code = raw.trim();
  if (!code) return { ok: false, error: 'Escribe el código' };
  if (code.length > 255) return { ok: false, error: 'Máximo 255 caracteres' };

  if (/^(\d{8}|\d{12}|\d{13})$/.test(code)) {
    if (!isValidGtin(code)) {
      return {
        ok: false,
        error: 'El número no es válido: revisa los dígitos (el último es de control)',
      };
    }
    const codeType: CodeType =
      code.length === 8 ? 'EAN_8' : code.length === 12 ? 'UPC_A' : 'EAN_13';
    return { ok: true, capture: normalizeCapture({ code, codeType, codeSource: 'MANUAL' }) };
  }
  // Texto libre: se representa como QR (admite cualquier caracter imprimible).
  if (/\p{Cc}/u.test(code)) return { ok: false, error: 'El código tiene caracteres no válidos' };
  return { ok: true, capture: { code, codeType: 'QR_CODE', codeSource: 'MANUAL' } };
}

/** Limites compartidos con el backend. */
export const PRODUCT_LIMITS = { nameMaxLength: 120, maxQuantity: 1_000_000 } as const;
