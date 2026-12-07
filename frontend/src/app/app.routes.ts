import type { Routes } from '@angular/router';

import { Shell } from './layout/shell/shell';

/** Cada feature se carga de forma diferida (lazy) para mantener pequeno el bundle inicial. */
export const routes: Routes = [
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
        path: '**',
        title: 'No encontrado | QR Project',
        loadComponent: () =>
          import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
