import { computed, Injectable, signal } from '@angular/core';

import { cartItemKey, cartTotal, type CartItem } from './domain/cart';

const MAX_QUANTITY = 99;

/** Carrito en memoria (simulado: en el sistema real ya existe el suyo). */
@Injectable()
export class CartStore {
  readonly #items = signal<readonly CartItem[]>([]);

  readonly items = this.#items.asReadonly();
  readonly count = computed(() => this.#items().reduce((sum, item) => sum + item.quantity, 0));
  readonly total = computed(() => cartTotal(this.#items()));
  readonly isEmpty = computed(() => this.#items().length === 0);

  add(item: Omit<CartItem, 'quantity'>, quantity = 1): void {
    const key = cartItemKey(item);
    this.#items.update((items) => {
      const existing = items.find((current) => cartItemKey(current) === key);
      if (!existing) return [...items, { ...item, quantity: clamp(quantity) }];
      return items.map((current) =>
        current === existing
          ? { ...current, quantity: clamp(current.quantity + quantity) }
          : current,
      );
    });
  }

  setQuantity(key: string, quantity: number): void {
    if (quantity < 1) {
      this.remove(key);
      return;
    }
    this.#items.update((items) =>
      items.map((item) =>
        cartItemKey(item) === key ? { ...item, quantity: clamp(quantity) } : item,
      ),
    );
  }

  remove(key: string): void {
    this.#items.update((items) => items.filter((item) => cartItemKey(item) !== key));
  }

  clear(): void {
    this.#items.set([]);
  }
}

function clamp(quantity: number): number {
  return Math.min(Math.max(Math.trunc(quantity), 1), MAX_QUANTITY);
}
