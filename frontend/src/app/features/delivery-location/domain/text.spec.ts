import { sanitizeUserText } from './text';

describe('sanitizeUserText', () => {
  it('colapsa espacios y saltos de linea', () => {
    expect(sanitizeUserText('  Calle 1\n\n  porton\tnegro  ', 100)).toBe('Calle 1 porton negro');
  });

  it('elimina caracteres de control', () => {
    expect(sanitizeUserText('Casa\u0000 azul\u200B', 100)).toBe('Casa azul');
  });

  it('recorta a la longitud maxima', () => {
    expect(sanitizeUserText('abcdef', 3)).toBe('abc');
  });
});
