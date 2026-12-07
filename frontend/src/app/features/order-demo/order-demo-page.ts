import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ModalDialog } from '../../shared/ui/modal-dialog/modal-dialog';
import { buildGoogleMapsLink } from '../delivery-location/domain/geo';
import {
  buildWhatsAppUrl,
  type DeliveryLocation,
} from '../delivery-location/domain/location-message';
import { LocationPicker } from '../delivery-location/ui/location-picker/location-picker';
import { CartStore } from './cart.store';
import { cartItemKey, formatAmount, lineTotal } from './domain/cart';
import { DEMO_PRODUCTS, type Product } from './domain/catalog';
import { buildOrderMessage } from './domain/order-message';
import { ORDER_DEMO_CONFIG } from './order-demo.config';
import { ProductCard } from './ui/product-card/product-card';
import { ProductDetail, type AddToCartEvent } from './ui/product-detail/product-detail';

const TOAST_DURATION_MS = 3500;

/**
 * Replica estatica del catalogo del cliente + funcionalidad nueva:
 * en el carrito, adjuntar la ubicacion de entrega al mensaje de WhatsApp.
 */
@Component({
  selector: 'app-order-demo-page',
  imports: [NgTemplateOutlet, ProductCard, ProductDetail, ModalDialog, LocationPicker],
  templateUrl: './order-demo-page.html',
  styleUrl: './order-demo-page.scss',
  providers: [CartStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.color-scheme]': 'theme()' },
})
export class OrderDemoPage {
  protected readonly config = inject(ORDER_DEMO_CONFIG);
  protected readonly cart = inject(CartStore);

  protected readonly theme = signal<'dark' | 'light'>('dark');
  protected readonly search = signal('');
  protected readonly searchByName = signal(true);
  protected readonly searchByDescription = signal(true);
  protected readonly products = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) return DEMO_PRODUCTS;
    return DEMO_PRODUCTS.filter(
      (product) =>
        (this.searchByName() && product.name.toLowerCase().includes(term)) ||
        (this.searchByDescription() &&
          [product.description, ...product.details].join(' ').toLowerCase().includes(term)),
    );
  });

  protected readonly selectedProduct = signal<Product | null>(null);
  protected readonly cartOpen = signal(false);
  protected readonly pickerOpen = signal(false);
  protected readonly toastVisible = signal(false);
  #toastTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly location = signal<DeliveryLocation | null>(null);
  protected readonly orderAttempted = signal(false);
  protected readonly locationMissing = computed(
    () => this.config.locationRequired && this.location() === null,
  );

  protected readonly cartItemKey = cartItemKey;
  protected readonly lineTotal = lineTotal;
  protected readonly formatAmount = formatAmount;
  protected readonly buildGoogleMapsLink = buildGoogleMapsLink;

  protected toggleTheme(): void {
    this.theme.update((theme) => (theme === 'dark' ? 'light' : 'dark'));
  }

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
    this.toastVisible.set(true);
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => this.toastVisible.set(false), TOAST_DURATION_MS);
  }

  protected openCart(): void {
    this.toastVisible.set(false);
    this.selectedProduct.set(null);
    this.cartOpen.set(true);
  }

  protected onLocationConfirmed(location: DeliveryLocation): void {
    this.location.set(location);
    this.pickerOpen.set(false);
  }

  protected order(): void {
    this.orderAttempted.set(true);
    if (this.cart.isEmpty() || this.locationMissing()) return;
    const message = buildOrderMessage(this.config.storeName, this.cart.items(), this.location());
    window.open(
      buildWhatsAppUrl(message, this.config.whatsappPhone),
      '_blank',
      'noopener,noreferrer',
    );
  }
}
