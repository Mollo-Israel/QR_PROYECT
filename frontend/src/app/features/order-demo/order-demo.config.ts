import { InjectionToken } from '@angular/core';

export interface OrderDemoConfig {
  /** Nombre del comercio en el saludo del mensaje. */
  storeName: string;
  /** Telefono de WhatsApp del comercio en formato internacional, solo digitos (Bolivia: 591). */
  whatsappPhone: string;
  /** Si es true, no se puede ordenar sin adjuntar la ubicacion. */
  locationRequired: boolean;
}

export const ORDER_DEMO_CONFIG = new InjectionToken<OrderDemoConfig>('ORDER_DEMO_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    storeName: 'Mis Compras Go',
    whatsappPhone: '59177998582',
    locationRequired: false,
  }),
});
