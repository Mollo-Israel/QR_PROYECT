import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import JsBarcode from 'jsbarcode';
import { toCanvas } from 'qrcode';

import type { CodeType } from '../../domain/product';

/** Formato de JsBarcode para cada tipo de barras. */
const JSBARCODE_FORMATS: Record<Exclude<CodeType, 'QR_CODE'>, string> = {
  EAN_13: 'EAN13',
  EAN_8: 'EAN8',
  UPC_A: 'UPC',
  UPC_E: 'UPCE',
  CODE_128: 'CODE128',
  CODE_39: 'CODE39',
  ITF: 'ITF',
  CODABAR: 'codabar',
};

/** Dibuja el codigo como QR (canvas) o como codigo de barras (SVG). */
@Component({
  selector: 'app-code-symbol',
  template: `
    @if (codeType() === 'QR_CODE') {
      <canvas #qr class="symbol symbol--qr" role="img" [attr.aria-label]="label()"></canvas>
    } @else {
      <svg #barcode class="symbol symbol--barcode" role="img" [attr.aria-label]="label()"></svg>
    }
    @if (failed()) {
      <span class="fallback">Sin vista previa</span>
    }
  `,
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      background: #fff;
      border-radius: 0.375rem;
      padding: 0.25rem;
      line-height: 0;
    }
    .symbol--qr {
      width: var(--symbol-size, 8rem);
      height: var(--symbol-size, 8rem);
      image-rendering: pixelated;
    }
    .symbol--barcode {
      width: calc(var(--symbol-size, 8rem) * 1.6);
      height: auto;
      max-width: 100%;
    }
    .fallback {
      color: #555;
      font-size: 0.75rem;
      line-height: 1.2;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeSymbol {
  readonly code = input.required<string>();
  readonly codeType = input.required<CodeType>();
  /** Texto legible bajo las barras (en miniaturas se oculta). */
  readonly showText = input(true);

  protected readonly failed = signal(false);
  protected readonly label = () => `Código ${this.code()}`;

  private readonly qrCanvas = viewChild<ElementRef<HTMLCanvasElement>>('qr');
  private readonly barcodeSvg = viewChild<ElementRef<SVGSVGElement>>('barcode');

  constructor() {
    effect(() => {
      const code = this.code();
      const type = this.codeType();
      const canvas = this.qrCanvas()?.nativeElement;
      const svg = this.barcodeSvg()?.nativeElement;
      this.failed.set(false);

      if (type === 'QR_CODE' && canvas) {
        toCanvas(canvas, code, { margin: 1, width: 256, errorCorrectionLevel: 'M' })
          .then(() => {
            // La libreria fija el tamano en linea; el tamano visible lo decide el CSS (--symbol-size).
            canvas.style.removeProperty('width');
            canvas.style.removeProperty('height');
          })
          .catch(() => {
            this.failed.set(true);
          });
      } else if (type !== 'QR_CODE' && svg) {
        this.#drawBarcode(svg, code, JSBARCODE_FORMATS[type]);
      }
    });
  }

  #drawBarcode(svg: SVGSVGElement, code: string, format: string): void {
    try {
      JsBarcode(svg, code, {
        format,
        displayValue: this.showText(),
        height: 60,
        margin: 4,
        fontSize: 14,
        background: '#ffffff',
      });
    } catch {
      // Codigo que el formato no puede representar (ej. mientras se escribe a mano).
      svg.replaceChildren();
      this.failed.set(true);
    }
  }
}
