import { buildGoogleMapsLink, type GeoPoint } from './geo';
import { sanitizeUserText } from './text';

/** Ubicacion confirmada por el usuario, lista para adjuntar al pedido. */
export interface DeliveryLocation {
  point: GeoPoint;
  /** 'gps' = ubicacion del dispositivo; 'manual' = marcada o ajustada en el mapa. */
  source: 'gps' | 'manual';
  /** Precision en metros (solo si source = 'gps'). */
  accuracyM: number | null;
  /** Direccion en texto (geocodificacion inversa o escrita por el usuario). */
  address: string;
  /** Referencia opcional: "porton negro", "2do piso"... */
  reference: string;
}

export const ADDRESS_MAX_LENGTH = 200;
export const REFERENCE_MAX_LENGTH = 120;

/**
 * Lineas del bloque de ubicacion en formato WhatsApp (*negrita*).
 * Se agregan al final del mensaje de pedido existente.
 */
export function buildLocationMessageLines(location: DeliveryLocation): string[] {
  const address = sanitizeUserText(location.address, ADDRESS_MAX_LENGTH);
  const reference = sanitizeUserText(location.reference, REFERENCE_MAX_LENGTH);

  return [
    '\u{1F4CD} *Ubicaci\u00F3n de entrega:*',
    address || 'Direcci\u00F3n no especificada (ver mapa)',
    ...(reference ? [`Referencia: ${reference}`] : []),
    `\u{1F5FA}\u{FE0F} Ver en el mapa: ${buildGoogleMapsLink(location.point)}`,
  ];
}

/** Agrega el bloque de ubicacion a un mensaje ya construido. */
export function appendLocationToMessage(
  message: string,
  location: DeliveryLocation | null,
): string {
  if (!location) return message;
  return `${message.trimEnd()}\n\n${buildLocationMessageLines(location).join('\n')}`;
}

/**
 * URL de WhatsApp con el mensaje codificado correctamente (UTF-8 via encodeURIComponent,
 * asi los emojis y tildes llegan bien). Sin telefono, WhatsApp deja elegir el chat.
 */
export function buildWhatsAppUrl(message: string, phone = ''): string {
  const digits = phone.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
