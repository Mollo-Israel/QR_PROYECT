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
const SCAN_INTERVAL_MS = 120;

/** Lecturas iguales y seguidas que exige la camara antes de dar un codigo por bueno. */
const REQUIRED_READS = 3;

/** Si el mismo codigo no se vuelve a ver en este tiempo, la confirmacion empieza de cero. */
const READ_WINDOW_MS = 1500;

/**
 * Zona que se analiza, en fracciones del visor. Coincide con el recuadro blanco
 * (`.viewport__frame` en el SCSS): solo se lee lo que esta dentro de el.
 */
const FRAME = { left: 0.12, top: 0.15, width: 0.76, height: 0.7 } as const;

const MULTIPLE_CODES_NOTICE =
  'Hay más de un código dentro del recuadro. Acerca la cámara para que quede uno solo.';

type Outcome = 'accepted' | 'multiple' | 'unsupported' | 'none';

/**
 * Lector de QR y codigos de barras con la camara (trasera en el movil).
 * Alternativa sin camara: subir una foto del codigo. Solo lee lo que esta dentro del
 * recuadro; al confirmar un codigo emite `detected` una sola vez y apaga la camara.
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
  /** Codigo candidato y cuantas veces seguidas se ha leido. */
  #candidate: { code: string; reads: number; lastSeen: number } | undefined;
  #canvas: HTMLCanvasElement | undefined;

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
        const found = supportedCodes(await reader.detect(bitmap));
        if (found.length > 1) {
          this.notice.set(
            'La foto tiene más de un código. Toma una foto en la que se vea uno solo.',
          );
          return;
        }
        const [first] = found;
        if (first) {
          this.#emit(first);
          return;
        }
        this.notice.set(
          'No se encontró ningún código en la imagen. Prueba con una foto más cercana y nítida.',
        );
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
        const frame = this.#cropToFrame(video);
        if (frame && this.#confirm(await reader.detect(frame)) === 'accepted') return;
      } catch {
        // Fotograma no disponible (ej. la camara se esta reiniciando): se reintenta.
      }
    }
    if (!this.#done) this.#scheduleScan(reader, video);
  }

  /**
   * Da un codigo por bueno solo si es el unico dentro del recuadro y se ha leido
   * REQUIRED_READS veces seguidas: evita tomar el codigo de al lado o una lectura erronea.
   */
  #confirm(detected: DetectedBarcode[]): Outcome {
    if (this.#done) return 'accepted';
    const found = supportedCodes(detected);

    if (found.length > 1) {
      this.#candidate = undefined;
      this.notice.set(MULTIPLE_CODES_NOTICE);
      return 'multiple';
    }
    const [code] = found;
    if (!code) {
      if (detected.length > 0) {
        this.notice.set(
          'Se detectó un código de un formato no admitido (solo QR y códigos de barras).',
        );
        return 'unsupported';
      }
      return 'none';
    }

    this.notice.set(null);
    const now = Date.now();
    const previous = this.#candidate;
    const reads =
      previous?.code === code.code && now - previous.lastSeen <= READ_WINDOW_MS
        ? previous.reads + 1
        : 1;
    this.#candidate = { code: code.code, reads, lastSeen: now };
    if (reads < REQUIRED_READS) return 'none';

    this.#emit(code);
    return 'accepted';
  }

  #emit(result: ScanResult): void {
    this.#done = true;
    this.#stopCamera();
    navigator.vibrate?.(80);
    this.detected.emit(result);
  }

  /**
   * Recorta del fotograma la zona del recuadro blanco. El video se muestra con
   * `object-fit: cover`, asi que se deshace ese escalado y recorte para que coincida.
   */
  #cropToFrame(video: HTMLVideoElement): HTMLCanvasElement | null {
    const viewWidth = video.clientWidth;
    const viewHeight = video.clientHeight;
    const { videoWidth, videoHeight } = video;
    if (!viewWidth || !viewHeight) return null;

    const scale = Math.max(viewWidth / videoWidth, viewHeight / videoHeight);
    const offsetX = (videoWidth * scale - viewWidth) / 2;
    const offsetY = (videoHeight * scale - viewHeight) / 2;
    const sx = (FRAME.left * viewWidth + offsetX) / scale;
    const sy = (FRAME.top * viewHeight + offsetY) / scale;
    const sw = Math.round((FRAME.width * viewWidth) / scale);
    const sh = Math.round((FRAME.height * viewHeight) / scale);

    this.#canvas ??= document.createElement('canvas');
    const canvas = this.#canvas;
    if (canvas.width !== sw) canvas.width = sw;
    if (canvas.height !== sh) canvas.height = sh;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(video, sx, sy, sw, sh, 0, 0, sw, sh);
    return canvas;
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

/** Codigos de formatos admitidos, sin repetir (un mismo codigo puede detectarse dos veces). */
function supportedCodes(detected: DetectedBarcode[]): ScanResult[] {
  const byCode = new Map<string, ScanResult>();
  for (const barcode of detected) {
    const codeType = codeTypeFromDetectorFormat(barcode.format);
    const code = barcode.rawValue.trim();
    if (codeType && code) byCode.set(code, { code, codeType });
  }
  return [...byCode.values()];
}
