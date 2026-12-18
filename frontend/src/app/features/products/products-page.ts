import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ModalDialog } from '../../shared/ui/modal-dialog/modal-dialog';
import { type ProductList, ProductsApi } from './data-access/products-api';
import {
  CODE_SOURCE_LABELS,
  CODE_TYPE_LABELS,
  type CodeCapture,
  type Product,
} from './domain/product';
import { toProductSaveError } from './domain/product-errors';
import { CodeSymbol } from './ui/code-symbol/code-symbol';
import { ProductDetail } from './ui/product-detail/product-detail';
import { ProductForm } from './ui/product-form/product-form';
import { ProductLookup } from './ui/product-lookup/product-lookup';

/**
 * Modal abierto. Flujo de alta:
 *   scan -> (codigo registrado)    -> detail (alreadyRegistered)
 *        -> (codigo no registrado) -> create (formulario con el codigo cargado)
 */
type Dialog =
  | { kind: 'scan' }
  | { kind: 'detail'; product: Product; alreadyRegistered: boolean }
  | { kind: 'create'; capture: CodeCapture }
  | { kind: 'edit'; product: Product }
  | { kind: 'delete'; product: Product };

/** /app/productos: listado con busqueda y CRUD; el alta empieza escaneando el codigo. */
@Component({
  selector: 'app-products-page',
  imports: [DatePipe, ModalDialog, ProductForm, ProductDetail, ProductLookup, CodeSymbol],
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
  /** Datos de cada modal (null si ese modal no esta abierto). */
  protected readonly detail = computed(() => this.#dialogOf('detail'));
  protected readonly creating = computed(() => this.#dialogOf('create'));
  protected readonly editing = computed(() => this.#dialogOf('edit'));
  protected readonly removing = computed(() => this.#dialogOf('delete'));

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly codeTypeLabels = CODE_TYPE_LABELS;
  protected readonly codeSourceLabels = CODE_SOURCE_LABELS;

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected open(dialog: Dialog): void {
    this.notice.set(null);
    this.deleteError.set(null);
    this.dialog.set(dialog);
  }

  protected closeDialog(): void {
    if (!this.deleting()) this.dialog.set(null);
  }

  protected onSaved(product: Product): void {
    const created = this.dialog()?.kind === 'create';
    this.dialog.set(null);
    this.notice.set(`Producto «${product.name}» ${created ? 'registrado' : 'actualizado'}.`);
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

  #dialogOf<K extends Dialog['kind']>(kind: K): Extract<Dialog, { kind: K }> | null {
    const dialog = this.dialog();
    return dialog?.kind === kind ? (dialog as Extract<Dialog, { kind: K }>) : null;
  }
}
