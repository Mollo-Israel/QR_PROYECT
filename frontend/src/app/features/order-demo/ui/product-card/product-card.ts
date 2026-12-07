import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { formatPrice } from '../../domain/cart';
import { minPrice, type Product } from '../../domain/catalog';

@Component({
  selector: 'app-product-card',
  template: `
    <article class="card">
      <div class="card__image" aria-hidden="true">📦</div>
      <span class="badge">{{ product().category }}</span>
      <h3 class="card__name">{{ product().name }}</h3>
      <p class="card__description">{{ product().description }}</p>
      <footer class="card__footer">
        <p class="card__price">
          <small>Desde</small>
          <strong>{{ formatPrice(minPrice(product())) }}</strong>
        </p>
        <button type="button" class="btn btn--outline" (click)="viewDetail.emit(product())">
          Ver Detalle →
        </button>
      </footer>
    </article>
  `,
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();
  readonly viewDetail = output<Product>();

  protected readonly formatPrice = formatPrice;
  protected readonly minPrice = minPrice;
}
