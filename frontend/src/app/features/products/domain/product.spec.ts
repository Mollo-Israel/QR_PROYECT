import { describe, expect, it } from 'vitest';

import { codeTypeFromDetectorFormat, normalizeCapture, parseManualCode } from './product';

describe('product domain', () => {
  it('traduce los formatos del lector y rechaza los no admitidos', () => {
    expect(codeTypeFromDetectorFormat('qr_code')).toBe('QR_CODE');
    expect(codeTypeFromDetectorFormat('upc_a')).toBe('UPC_A');
    expect(codeTypeFromDetectorFormat('pdf417')).toBeNull();
  });

  it('normaliza un UPC-A a su EAN-13 equivalente', () => {
    expect(
      normalizeCapture({ code: '051111407592', codeType: 'UPC_A', codeSource: 'SCANNED' }),
    ).toEqual({ code: '0051111407592', codeType: 'EAN_13', codeSource: 'SCANNED' });
  });

  it.each([
    ['4006381333931', '4006381333931', 'EAN_13'],
    ['051111407592', '0051111407592', 'EAN_13'],
    ['96385074', '96385074', 'EAN_8'],
    ['  QR-8F3K2M9XQ7 ', 'QR-8F3K2M9XQ7', 'QR_CODE'],
  ] as const)('interpreta el codigo manual %s', (raw, code, codeType) => {
    expect(parseManualCode(raw)).toEqual({
      ok: true,
      capture: { code, codeType, codeSource: 'MANUAL' },
    });
  });

  it('rechaza un EAN con digito de control erroneo o un codigo vacio', () => {
    expect(parseManualCode('4006381333932').ok).toBe(false);
    expect(parseManualCode('   ').ok).toBe(false);
  });
});
