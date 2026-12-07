import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ModalDialog } from '../../shared/ui/modal-dialog/modal-dialog';
import { type ProductList, ProductsApi } from './data-access/products-api';
import { CODE_SOURCE_LABELS, CODE_TYPE_LABELS, type Product } from './domain/product';
import { toProductSaveError } from './domain/product-errors';
import { CodeSymbol } from './ui/code-symbol/code-symbol';
import { ProductForm } from './ui/product-form/product-form';

/** Modal abierto: alta, edicion o confirmacion de borrado. */
type Dialog =
  { kind: 'create' } | { kind: 'edit'; product: Product } | { kind: 'delete'; product: Product };

/** /app/productos: listado con busqueda y CRUD; el alta se hace escaneando QR o barras. */
@Component({
  selector: 'app-products-page',
  imports: [DatePipe, ModalDialog, ProductForm, CodeSymbol],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {
  readonly #api = inject(ProductsApi);

  protected readonly search = signal('');
  protected readonly products = httpResource<ProductList>(() =>
    this.#api.listRequest(this.search()),
  );
  protected readonly items = computed(() =>
    this.products.hasValue() ? this.products.value().items : [],
  );

  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly formProduct = computed(() => {
    const dialog = this.dialog();
    return dialog?.kind === 'edit' ? dialog.product : null;
  });
  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly codeTypeLabels = CODE_TYPE_LABELS;
  protected readonly codeSourceLabels = CODE_SOURCE_LABELS;

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected openCreate(): void {
    this.notice.set(null);
    this.dialog.set({ kind: 'create' });
  }

  protected openEdit(product: Product): void {
    this.notice.set(null);
    this.dialog.set({ kind: 'edit', product });
  }

  protected openDelete(product: Product): void {
    this.notice.set(null);
    this.deleteError.set(null);
    this.dialog.set({ kind: 'delete', product });
  }

  protected closeDialog(): void {
    if (!this.deleting()) this.dialog.set(null);
  }

  protected onSaved(product: Product): void {
    const created = this.dialog()?.kind === 'create';
    this.dialog.set(null);
    this.notice.set(`Producto «${product.name}» ${created ? 'creado' : 'actualizado'}.`);
    this.products.reload();
  }

  protected async confirmDelete(product: Product): Promise<void> {
    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.#api.remove(product.id);
      this.dialog.set(null);
      this.notice.set(`Producto «${product.name}» eliminado.`);
      this.products.reload();
    } catch (error) {
      this.deleteError.set(toProductSaveError(error).message);
    } finally {
      this.deleting.set(false);
    }
  }
}
