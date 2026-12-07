import type { DeliveryLocation } from '../../delivery-location/domain/location-message';
import type { CartItem } from './cart';
import { buildOrderMessage } from './order-message';

const items: CartItem[] = [
  {
    productId: 'a',
    productName: 'Encendedor a presión',
    optionId: 'cajita',
    optionLabel: 'Cajita',
    unitPrice: 60,
    quantity: 1,
  },
  {
    productId: 'b',
    productName: 'Encendedor Rompe viento',
    optionId: 'cajita',
    optionLabel: 'Cajita',
    unitPrice: 90,
    quantity: 2,
  },
];

const location: DeliveryLocation = {
  point: { lat: -17.3935, lng: -66.157 },
  source: 'manual',
  accuracyM: null,
  address: 'Plaza 14 de Septiembre, Centro Histórico, Cochabamba',
  reference: '',
};

describe('buildOrderMessage', () => {
  it('replica el formato del pedido actual del cliente', () => {
    expect(buildOrderMessage('Mis Compras Go', items, null)).toBe(
      [
        '¡Hola Mis Compras Go! Me gustaría adquirir los siguientes productos desde la tienda virtual:',
        '',
        '📦 *Detalle del Pedido:*',
        '▪️ *Encendedor a presión* (Cajita)',
        '   └ 1 x Bs 60 = *Bs 60.00*',
        '▪️ *Encendedor Rompe viento* (Cajita)',
        '   └ 2 x Bs 90 = *Bs 180.00*',
        '',
        '💰 *Total estimado: Bs 240.00*',
      ].join('\n'),
    );
  });

  it('agrega el bloque de ubicacion al final', () => {
    const message = buildOrderMessage('Mis Compras Go', items, location);
    expect(
      message.endsWith(
        [
          '💰 *Total estimado: Bs 240.00*',
          '',
          '📍 *Ubicación de entrega:*',
          'Plaza 14 de Septiembre, Centro Histórico, Cochabamba',
          '🗺️ Ver en el mapa: https://www.google.com/maps/search/?api=1&query=-17.393500,-66.157000',
        ].join('\n'),
      ),
    ).toBe(true);
  });
});
