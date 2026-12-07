export interface PriceOption {
  id: string;
  label: string;
  detail: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  options: readonly PriceOption[];
}

/** Catalogo simulado (sin imagenes) que replica la estructura del sistema del cliente. */
export const DEMO_PRODUCTS: readonly Product[] = [
  {
    id: 'encendedor-presion',
    name: 'Encendedor a presión',
    description: 'Cajita de 50 encendedores',
    category: 'Encendedores',
    options: [
      { id: 'cajita', label: 'Cajita', detail: 'Trae 50 encendedores', price: 60 },
      {
        id: 'caja',
        label: 'Caja (por mayor)',
        detail: '20 cajitas x 50 encendedores',
        price: 1100,
      },
    ],
  },
  {
    id: 'encendedor-rompe-viento',
    name: 'Encendedor Rompe viento',
    description: 'Cajita de 25 encendedores',
    category: 'Encendedores',
    options: [
      { id: 'cajita', label: 'Cajita', detail: 'Trae 25 encendedores', price: 90 },
      {
        id: 'caja',
        label: 'Caja (por mayor)',
        detail: '20 cajitas x 25 encendedores',
        price: 2500,
      },
    ],
  },
  {
    id: 'albumina',
    name: 'Albúmina natural',
    description: 'Proteína de clara de huevo, bolsa de 1 Kg',
    category: 'Suplementos',
    options: [{ id: 'bolsa', label: 'Bolsa 1 Kg', detail: 'Sabor natural', price: 85 }],
  },
];
