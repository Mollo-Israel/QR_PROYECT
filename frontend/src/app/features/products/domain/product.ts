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

/** Tipo de registro que elige el usuario. */
export type RegisterKind = 'QR' | 'BARCODE';

/** Tipos que el backend sabe generar: uno por tipo de registro. */
export const GENERATED_CODE_TYPE: Record<RegisterKind, CodeType> = {
  QR: 'QR_CODE',
  BARCODE: 'EAN_13',
};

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

export function registerKindOf(codeType: CodeType): RegisterKind {
  return codeType === 'QR_CODE' ? 'QR' : 'BARCODE';
}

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

/** Tipo de barras mas probable para un codigo escrito a mano. */
export function inferBarcodeType(code: string): CodeType {
  if (/^\d{13}$/.test(code)) return 'EAN_13';
  if (/^\d{12}$/.test(code)) return 'UPC_A';
  if (/^\d{8}$/.test(code)) return 'EAN_8';
  return 'CODE_128';
}

/** Limites compartidos con el backend. */
export const PRODUCT_LIMITS = { nameMaxLength: 120, maxQuantity: 1_000_000 } as const;
