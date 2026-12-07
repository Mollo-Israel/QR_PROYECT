import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Segunda funcionalidad (se definira en el siguiente batch). */
@Component({
  selector: 'app-products-page',
  template: `
    <section>
      <h1>Productos</h1>
      <p>Esta funcionalidad se construirá en la siguiente etapa.</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {}
