import {
  appendLocationToMessage,
  buildLocationMessageLines,
  buildWhatsAppUrl,
  type DeliveryLocation,
} from './location-message';

const location: DeliveryLocation = {
  point: { lat: -17.3935, lng: -66.157 },
  source: 'gps',
  accuracyM: 10,
  address: 'Plaza 14 de Septiembre, Centro, Cochabamba',
  reference: 'Porton negro',
};

describe('location-message', () => {
  it('construye el bloque de ubicacion con direccion, referencia y enlace', () => {
    expect(buildLocationMessageLines(location)).toEqual([
      '\u{1F4CD} *Ubicaci\u00F3n de entrega:*',
      'Plaza 14 de Septiembre, Centro, Cochabamba',
      'Referencia: Porton negro',
      '\u{1F5FA}\u{FE0F} Ver en el mapa: https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000',
    ]);
  });

  it('omite la referencia vacia y avisa si no hay direccion', () => {
    const lines = buildLocationMessageLines({ ...location, address: '  ', reference: '' });
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('Direcci\u00F3n no especificada (ver mapa)');
  });

  it('agrega el bloque al final de un mensaje existente', () => {
    const result = appendLocationToMessage('Pedido\n', location);
    expect(result.startsWith('Pedido\n\n\u{1F4CD}')).toBe(true);
  });

  it('no cambia el mensaje si no hay ubicacion', () => {
    expect(appendLocationToMessage('Pedido', null)).toBe('Pedido');
  });

  it('codifica el mensaje en UTF-8 (emojis y tildes intactos)', () => {
    const url = buildWhatsAppUrl('\u{1F4CD} Ubicaci\u00F3n *ok*', '+591 700-00000');
    expect(url.startsWith('https://wa.me/59170000000?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1] ?? '')).toBe('\u{1F4CD} Ubicaci\u00F3n *ok*');
  });

  it('sin telefono deja que el usuario elija el chat', () => {
    expect(buildWhatsAppUrl('hola')).toBe('https://wa.me/?text=hola');
  });
});
