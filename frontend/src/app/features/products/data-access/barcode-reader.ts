import type { DetectedBarcode } from 'barcode-detector/ponyfill';

import { SCANNABLE_FORMATS } from '../domain/product';

/** Ruta publica del motor de lectura (copiado desde node_modules en angular.json). */
const WASM_DIR = 'zxing/';

export interface BarcodeReader {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

let reader: Promise<BarcodeReader> | undefined;

/**
 * Lector de QR y codigos de barras basado en ZXing (WebAssembly) con la API estandar
 * BarcodeDetector. Funciona igual en todos los navegadores (Chrome, Safari, Firefox),
 * no usa servicios externos y se carga solo cuando se abre el escaner.
 */
export function loadBarcodeReader(): Promise<BarcodeReader> {
  reader ??= import('barcode-detector/ponyfill')
    .then(({ BarcodeDetector, prepareZXingModule }) => {
      prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) =>
            path.endsWith('.wasm')
              ? new URL(WASM_DIR + path, document.baseURI).href
              : prefix + path,
        },
      });
      return new BarcodeDetector({ formats: SCANNABLE_FORMATS as never });
    })
    .catch((error: unknown) => {
      reader = undefined; // permite reintentar
      throw error;
    });
  return reader;
}
