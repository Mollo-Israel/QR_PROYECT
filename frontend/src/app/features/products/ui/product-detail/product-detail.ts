import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { CODE_SOURCE_LABELS, CODE_TYPE_LABELS, type Product } from '../../domain/product';
import { CodeSymbol } from '../code-symbol/code-symbol';

/** Ficha de un producto: su codigo dibujado y todos sus datos. */
@Component({
  selector: 'app-product-detail',
  imports: [DatePipe, CodeSymbol],
  template: `
    @if (alreadyRegistered()) {
      <p class="alert alert--info" role="status">Este código ya está registrado en el sistema.</p>
    }
    <div class="detail">
      <app-code-symbol
        class="detail__symbol"
        [code]="product().code"
        [codeType]="product().codeType"
      />
      <dl class="detail__data">
        <dt>Nombre</dt>
        <dd class="detail__name">{{ product().name }}</dd>
        <dt>Cantidad</dt>
        <dd>{{ product().quantity }}</dd>
        <dt>Código</dt>
        <dd>
          <code>{{ product().code }}</code>
        </dd>
        <dt>Tipo</dt>
        <dd>
          {{ codeTypeLabels[product().codeType] }} · {{ codeSourceLabels[product().codeSource] }}
        </dd>
        <dt>Registrado</dt>
        <dd>{{ product().createdAt | date: 'dd/MM/yyyy HH:mm' }}</dd>
        <dt>Actualizado</dt>
        <dd>{{ product().updatedAt | date: 'dd/MM/yyyy HH:mm' }}</dd>
      </dl>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }
    .detail {
      display: grid;
      gap: 1.25rem;
      align-items: center;
      @media (width >= 560px) {
        grid-template-columns: auto 1fr;
      }
    }
    .detail__symbol {
      justify-self: center;
      border: 1px solid var(--color-border);
    }
    .detail__data {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.375rem 1rem;
      margin: 0;
      dt {
        font-weight: 600;
        color: var(--color-text-muted);
      }
      dd {
        margin: 0;
        overflow-wrap: anywhere;
      }
    }
    code {
      font-size: 1rem;
      font-weight: 600;
    }
    .detail__name {
      font-size: 1.125rem;
      font-weight: 700;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetail {
  readonly product = input.required<Product>();
  /** Se llego aqui escaneando un codigo que ya existe. */
  readonly alreadyRegistered = input(false);

  protected readonly codeTypeLabels = CODE_TYPE_LABELS;
  protected readonly codeSourceLabels = CODE_SOURCE_LABELS;
}
