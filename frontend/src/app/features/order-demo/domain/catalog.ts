export interface PriceOption {
  id: string;
  label: string;
  detail: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  /** Subtitulo corto de la tarjeta. */
  description: string;
  category: string;
  /** Lineas de la "Descripcion completa". */
  details: readonly string[];
  options: readonly PriceOption[];
}

/** Catalogo simulado (sin imagenes) con la estructura del sistema del cliente. */
export const DEMO_PRODUCTS: readonly Product[] = [
  {
    id: 'encendedor-presion',
    name: 'Encendedor a presión',
    description: 'Cajita de 50 encendedores',
    category: 'Encendedores',
    details: ['Marca: Gmg click', '✅ Recargable', '✅ Encendido a presión'],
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
    details: ['Marca: Gmg click', '✅ Recargable', '✅ Resistente al viento'],
    options: [
      { id: 'cajita', label: 'Cajita', detail: 'Trae 25 encendedores', price: 90 },
      {
        id: 'caja',
        label: 'Caja (por mayor)',
        detail: '20 cajitas x 25 encendedores (total: 500 unidades)',
        price: 2500,
      },
    ],
  },
  {
    id: 'proteina-clara-huevo',
    name: 'Proteína de Clara de Huevo de 1 Kg',
    description: '20 gramos de proteína',
    category: 'Proteínas',
    details: [
      'Presentación de 1 kg (para 36 servicios)',
      '✅ 20 - 22 gramos de proteína por servicio',
      '✅ Sin lactosa',
      '✅ Sin gluten',
    ],
    options: [{ id: 'unidad', label: 'Unidad', detail: 'Presentación de 1 kg', price: 265 }],
  },
];

export const minPrice = (product: Product): number =>
  Math.min(...product.options.map((option) => option.price));
