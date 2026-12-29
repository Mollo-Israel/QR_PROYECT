import { describe, expect, it } from 'vitest';

import { generateCode, gtinCheckDigit, validateCode } from './product-code.js';

describe('product-code', () => {
  it('calcula el digito verificador GS1', () => {
    expect(gtinCheckDigit('400638133393')).toBe(1); // EAN-13 4006381333931
    expect(gtinCheckDigit('05111140759')).toBe(2); // UPC-A 051111407592
    expect(gtinCheckDigit('9638507')).toBe(4); // EAN-8 96385074
  });

  it.each([
    ['EAN_13', '4006381333931'],
    ['UPC_A', '051111407592'],
    ['EAN_8', '96385074'],
    ['UPC_E', '01234565'],
    ['CODE_128', 'ABC-123 xyz'],
    ['CODE_39', 'PRODUCTO-42'],
    ['ITF', '12345678'],
    ['CODABAR', 'A12345B'],
    ['QR_CODE', 'https://ejemplo.com/p/1?x=ñ'],
  ] as const)('acepta %s valido: %s', (type, code) => {
    expect(validateCode(type, code)).toBeNull();
  });

  it.each([
    ['EAN_13', '4006381333932'], // digito verificador incorrecto
    ['EAN_13', '40063813339'],
    ['UPC_A', '051111407593'],
    ['CODE_39', 'minusculas'],
    ['ITF', '123'],
    ['QR_CODE', ''],
    ['QR_CODE', 'linea1\nlinea2'],
  ] as const)('rechaza %s invalido: %j', (type, code) => {
    expect(validateCode(type, code)).toEqual(expect.any(String));
  });

  it('genera un QR "QR-" + 10 caracteres base32 de Crockford', () => {
    const code = generateCode('QR_CODE');
    expect(code).toMatch(/^QR-[0-9A-HJKMNP-TV-Z]{10}$/);
    expect(validateCode('QR_CODE', code)).toBeNull();
  });

  it('genera un EAN-13 interno (prefijo 20) con digito verificador valido', () => {
    for (let i = 0; i < 50; i++) {
      const code = generateCode('EAN_13');
      expect(code).toMatch(/^20\d{11}$/);
      expect(validateCode('EAN_13', code)).toBeNull();
    }
  });

  it('es determinista con un generador aleatorio inyectado', () => {
    expect(generateCode('EAN_13', () => 0)).toBe('2000000000008');
    expect(generateCode('QR_CODE', () => 0)).toBe('QR-0000000000');
  });
});
