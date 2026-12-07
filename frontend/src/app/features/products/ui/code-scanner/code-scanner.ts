import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { DetectedBarcode } from 'barcode-detector/ponyfill';

import { type BarcodeReader, loadBarcodeReader } from '../../data-access/barcode-reader';
import { type CodeType, codeTypeFromDetectorFormat } from '../../domain/product';
import { cameraErrorMessage } from './camera-errors';

export interface ScanResult {
  code: string;
  codeType: CodeType;
}

type Status = 'starting' | 'scanning' | 'error';

/** Cada cuanto se analiza un fotograma (suficiente para leer al instante sin gastar bateria). */
const SCAN_INTERVAL_MS = 150;

/**
 * Lector de QR y codigos de barras con la camara (trasera en el movil).
 * Alternativa sin camara: subir una foto del codigo. Al leer un codigo valido emite
 * `detected` una sola vez y apaga la camara.
 */
@Component({
  selector: 'app-code-scanner',
  templateUrl: './code-scanner.html',
  styleUrl: './code-scanner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CodeScanner {
  readonly detected = output<ScanResult>();

  protected readonly status = signal<Status>('starting');
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly readingImage = signal(false);

  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  #stream: MediaStream | undefined;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #done = false;

  constructor() {
    afterNextRender(() => void this.start());
    inject(DestroyRef).onDestroy(() => {
      this.#done = true;
      this.#stopCamera();
    });
  }

  protected async start(): Promise<void> {
    this.status.set('starting');
    this.error.set(null);

    if (!window.isSecureContext || !('mediaDevices' in navigator)) {
      this.#fail(
        'La cámara solo está disponible en páginas seguras (HTTPS). Puedes subir una foto del código.',
      );
      return;
    }

    let reader: BarcodeReader;
    try {
      reader = await loadBarcodeReader();
    } catch {
      this.#fail(
        'No se pudo cargar el lector de códigos. Revisa tu conexión e inténtalo de nuevo.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      if (this.#done) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
        return;
      }
      this.#stream = stream;
      const video = this.video().nativeElement;
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      this.status.set('scanning');
      this.#scheduleScan(reader, video);
    } catch (error) {
      this.#stopCamera();
      this.#fail(cameraErrorMessage(error));
    }
  }

  protected async onImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permite elegir la misma foto otra vez
    if (!file) return;

    this.notice.set(null);
    this.readingImage.set(true);
    try {
      const reader = await loadBarcodeReader();
      const bitmap = await createImageBitmap(file);
      try {
        const found = await reader.detect(bitmap);
        const outcome = this.#accept(found);
        if (outcome === 'none') {
          this.notice.set(
            'No se encontró ningún código en la imagen. Prueba con una foto más cercana y nítida.',
          );
        }
      } finally {
        bitmap.close();
      }
    } catch {
      this.notice.set('No se pudo leer la imagen. Usa una foto JPG o PNG.');
    } finally {
      this.readingImage.set(false);
    }
  }

  #scheduleScan(reader: BarcodeReader, video: HTMLVideoElement): void {
    this.#timer = setTimeout(() => {
      void this.#scanFrame(reader, video);
    }, SCAN_INTERVAL_MS);
  }

  async #scanFrame(reader: BarcodeReader, video: HTMLVideoElement): Promise<void> {
    if (this.#done) return;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0) {
      try {
        if (this.#accept(await reader.detect(video)) === 'accepted') return;
      } catch {
        // Fotograma no disponible (ej. la camara se esta reiniciando): se reintenta.
      }
    }
    if (!this.#done) this.#scheduleScan(reader, video);
  }

  /** Acepta el primer codigo de un formato admitido y termina la lectura. */
  #accept(found: DetectedBarcode[]): 'accepted' | 'unsupported' | 'none' {
    if (this.#done) return 'accepted';
    for (const barcode of found) {
      const codeType = codeTypeFromDetectorFormat(barcode.format);
      const code = barcode.rawValue.trim();
      if (codeType && code) {
        this.#done = true;
        this.#stopCamera();
        navigator.vibrate?.(80);
        this.detected.emit({ code, codeType });
        return 'accepted';
      }
    }
    if (found.length > 0) {
      this.notice.set(
        'Se detectó un código de un formato no admitido (solo QR y códigos de barras).',
      );
      return 'unsupported';
    }
    return 'none';
  }

  #fail(message: string): void {
    this.status.set('error');
    this.error.set(message);
  }

  #stopCamera(): void {
    clearTimeout(this.#timer);
    this.#stream?.getTracks().forEach((track) => {
      track.stop();
    });
    this.#stream = undefined;
  }
}
