import type { Routes } from '@angular/router';

import { Shell } from './layout/shell/shell';

/** Cada feature se carga de forma diferida (lazy) para mantener pequeno el bundle inicial. */
export const routes: Routes = [
  // Demo a pantalla completa con la disposicion del catalogo del cliente (sin el layout general).
  {
    path: 'app/map',
    title: 'Pedido con ubicación | QR Project',
    loadComponent: () =>
      import('./features/order-demo/order-demo-page').then((m) => m.OrderDemoPage),
  },
  {
    path: '',
    component: Shell,
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Inicio | QR Project',
        loadComponent: () => import('./features/home/home-page').then((m) => m.HomePage),
      },
      {
        path: 'app/productos',
        title: 'Productos | QR Project',
        loadComponent: () =>
          import('./features/products/products-page').then((m) => m.ProductsPage),
      },
      {
        path: '**',
        title: 'No encontrado | QR Project',
        loadComponent: () =>
          import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
