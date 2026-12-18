import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';

import { ProductsApi } from '../../data-access/products-api';
import {
  type CodeCapture,
  normalizeCapture,
  parseManualCode,
  type Product,
} from '../../domain/product';
import { toProductSaveError } from '../../domain/product-errors';
import { CodeScanner, type ScanResult } from '../code-scanner/code-scanner';

/**
 * Paso 1 del alta: leer el codigo (camara, foto o a mano) y consultar si ya esta registrado.
 * - Registrado     -> `found` con el producto (se muestra su detalle).
 * - No registrado  -> `notFound` con el codigo (se abre el formulario).
 */
@Component({
  selector: 'app-product-lookup',
  imports: [CodeScanner],
  templateUrl: './product-lookup.html',
  styleUrl: './product-lookup.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductLookup {
  readonly found = output<Product>();
  readonly notFound = output<CodeCapture>();

  readonly #api = inject(ProductsApi);

  /** Codigo que se esta consultando (la camara se apaga mientras tanto). */
  protected readonly searching = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly manualCode = signal('');
  protected readonly manualError = signal<string | null>(null);

  protected onScanned(result: ScanResult): void {
    void this.#lookup(normalizeCapture({ ...result, codeSource: 'SCANNED' }));
  }

  protected onManualInput(event: Event): void {
    this.manualCode.set((event.target as HTMLInputElement).value);
    this.manualError.set(null);
  }

  protected submitManual(event: Event): void {
    event.preventDefault();
    if (this.searching()) return;
    const result = parseManualCode(this.manualCode());
    if (!result.ok) {
      this.manualError.set(result.error);
      return;
    }
    void this.#lookup(result.capture);
  }

  async #lookup(capture: CodeCapture): Promise<void> {
    this.searching.set(capture.code);
    this.error.set(null);
    try {
      const product = await this.#api.lookup(capture.code);
      if (product) this.found.emit(product);
      else this.notFound.emit(capture);
    } catch (error) {
      this.error.set(
        toProductSaveError(error).message ?? 'No se pudo consultar el código. Inténtalo de nuevo.',
      );
    } finally {
      this.searching.set(null);
    }
  }
}
