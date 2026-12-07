export interface CartItem {
  productId: string;
  productName: string;
  optionId: string;
  optionLabel: string;
  unitPrice: number;
  quantity: number;
}

export const cartItemKey = (item: Pick<CartItem, 'productId' | 'optionId'>): string =>
  `${item.productId}:${item.optionId}`;

export const lineTotal = (item: CartItem): number => item.unitPrice * item.quantity;

export const cartTotal = (items: readonly CartItem[]): number =>
  items.reduce((sum, item) => sum + lineTotal(item), 0);

/** "Bs 60" para precios enteros, "Bs 60.50" con decimales. */
export function formatPrice(amount: number): string {
  return `Bs ${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

/** Siempre con 2 decimales: "Bs 60.00". */
export function formatAmount(amount: number): string {
  return `Bs ${amount.toFixed(2)}`;
}
