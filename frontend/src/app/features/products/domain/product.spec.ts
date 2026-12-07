import { describe, expect, it } from 'vitest';

import { codeTypeFromDetectorFormat, inferBarcodeType, registerKindOf } from './product';

describe('product domain', () => {
  it('traduce los formatos del lector y rechaza los no admitidos', () => {
    expect(codeTypeFromDetectorFormat('qr_code')).toBe('QR_CODE');
    expect(codeTypeFromDetectorFormat('upc_a')).toBe('UPC_A');
    expect(codeTypeFromDetectorFormat('pdf417')).toBeNull();
  });

  it.each([
    ['7790001234560', 'EAN_13'],
    ['051111407592', 'UPC_A'],
    ['96385074', 'EAN_8'],
    ['ABC-123', 'CODE_128'],
  ] as const)('infiere el tipo de barras de %s', (code, type) => {
    expect(inferBarcodeType(code)).toBe(type);
  });

  it('agrupa los tipos en QR o barras', () => {
    expect(registerKindOf('QR_CODE')).toBe('QR');
    expect(registerKindOf('EAN_13')).toBe('BARCODE');
  });
});
