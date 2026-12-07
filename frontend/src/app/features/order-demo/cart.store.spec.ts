import { CartStore } from './cart.store';

const item = {
  productId: 'p',
  productName: 'Producto',
  optionId: 'o',
  optionLabel: 'Opción',
  unitPrice: 10,
};

describe('CartStore', () => {
  let cart: CartStore;
  beforeEach(() => (cart = new CartStore()));

  it('agrega y acumula la misma opcion', () => {
    cart.add(item, 2);
    cart.add(item, 3);
    expect(cart.items()).toHaveLength(1);
    expect(cart.count()).toBe(5);
    expect(cart.total()).toBe(50);
  });

  it('separa opciones distintas del mismo producto', () => {
    cart.add(item);
    cart.add({ ...item, optionId: 'otra' });
    expect(cart.items()).toHaveLength(2);
  });

  it('elimina el item si la cantidad baja de 1 y limita el maximo', () => {
    cart.add(item);
    cart.setQuantity('p:o', 500);
    expect(cart.count()).toBe(99);
    cart.setQuantity('p:o', 0);
    expect(cart.isEmpty()).toBe(true);
  });

  it('vacia el carrito', () => {
    cart.add(item);
    cart.clear();
    expect(cart.total()).toBe(0);
  });
});
