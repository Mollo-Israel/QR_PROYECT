import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ModalDialog } from '../../shared/ui/modal-dialog/modal-dialog';
import { buildGoogleMapsLink } from '../delivery-location/domain/geo';
import {
  buildWhatsAppUrl,
  type DeliveryLocation,
} from '../delivery-location/domain/location-message';
import { LocationPicker } from '../delivery-location/ui/location-picker/location-picker';
import { CartStore } from './cart.store';
import { cartItemKey, formatAmount, formatPrice, lineTotal } from './domain/cart';
import { DEMO_PRODUCTS } from './domain/catalog';
import { buildOrderMessage } from './domain/order-message';
import { ORDER_DEMO_CONFIG } from './order-demo.config';
import { ProductCard, type AddToCartEvent } from './ui/product-card/product-card';

/**
 * Demo del flujo de pedido por WhatsApp (simulado) + funcionalidad nueva:
 * adjuntar la ubicacion de entrega (mapa, enlace y direccion) al mensaje.
 */
@Component({
  selector: 'app-order-demo-page',
  imports: [ProductCard, ModalDialog, LocationPicker],
  templateUrl: './order-demo-page.html',
  styleUrl: './order-demo-page.scss',
  providers: [CartStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDemoPage {
  protected readonly config = inject(ORDER_DEMO_CONFIG);
  protected readonly cart = inject(CartStore);
  protected readonly products = DEMO_PRODUCTS;

  protected readonly location = signal<DeliveryLocation | null>(null);
  protected readonly pickerOpen = signal(false);
  protected readonly orderAttempted = signal(false);

  protected readonly message = computed(() =>
    buildOrderMessage(this.config.storeName, this.cart.items(), this.location()),
  );
  protected readonly locationMissing = computed(
    () => this.config.locationRequired && this.location() === null,
  );

  protected readonly cartItemKey = cartItemKey;
  protected readonly lineTotal = lineTotal;
  protected readonly formatAmount = formatAmount;
  protected readonly formatPrice = formatPrice;
  protected readonly buildGoogleMapsLink = buildGoogleMapsLink;

  protected addToCart({ product, option, quantity }: AddToCartEvent): void {
    this.cart.add(
      {
        productId: product.id,
        productName: product.name,
        optionId: option.id,
        optionLabel: option.label,
        unitPrice: option.price,
      },
      quantity,
    );
  }

  protected onLocationConfirmed(location: DeliveryLocation): void {
    this.location.set(location);
    this.pickerOpen.set(false);
  }

  protected order(): void {
    this.orderAttempted.set(true);
    if (this.cart.isEmpty() || this.locationMissing()) return;
    const url = buildWhatsAppUrl(this.message(), this.config.whatsappPhone);
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
