import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { formatPrice } from '../../domain/cart';
import type { PriceOption, Product } from '../../domain/catalog';

export interface AddToCartEvent {
  product: Product;
  option: PriceOption;
  quantity: number;
}

/** Contenido de la cartilla del producto: opciones de precio, cantidad y descripcion. */
@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetail {
  readonly product = input.required<Product>();
  readonly added = output<AddToCartEvent>();

  protected readonly formatPrice = formatPrice;
  protected readonly selectedOptionId = linkedSignal(() => this.product().options[0]?.id ?? '');
  protected readonly quantity = signal(1);
  protected readonly selectedOption = computed(() =>
    this.product().options.find((option) => option.id === this.selectedOptionId()),
  );

  protected changeQuantity(delta: number): void {
    this.quantity.update((value) => Math.min(Math.max(value + delta, 1), 99));
  }

  protected add(): void {
    const option = this.selectedOption();
    if (!option) return;
    this.added.emit({ product: this.product(), option, quantity: this.quantity() });
    this.quantity.set(1);
  }
}
