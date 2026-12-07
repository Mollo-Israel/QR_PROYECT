import {
  appendLocationToMessage,
  type DeliveryLocation,
} from '../../delivery-location/domain/location-message';
import { cartTotal, formatAmount, formatPrice, lineTotal, type CartItem } from './cart';

/**
 * Mensaje de pedido con el MISMO formato que usa hoy el sistema del cliente,
 * mas el bloque de ubicacion (la funcionalidad nueva) al final.
 */
export function buildOrderMessage(
  storeName: string,
  items: readonly CartItem[],
  location: DeliveryLocation | null,
): string {
  const lines = [
    `\u00A1Hola ${storeName}! Me gustar\u00EDa adquirir los siguientes productos desde la tienda virtual:`,
    '',
    '\u{1F4E6} *Detalle del Pedido:*',
    ...items.flatMap((item) => [
      `\u25AA\u{FE0F} *${item.productName}* (${item.optionLabel})`,
      `   \u2514 ${item.quantity} x ${formatPrice(item.unitPrice)} = *${formatAmount(lineTotal(item))}*`,
    ]),
    '',
    `\u{1F4B0} *Total estimado: ${formatAmount(cartTotal(items))}*`,
  ];

  return appendLocationToMessage(lines.join('\n'), location);
}
