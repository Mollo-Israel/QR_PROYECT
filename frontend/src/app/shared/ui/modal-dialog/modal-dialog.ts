import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Modal accesible basado en <dialog> nativo (foco atrapado, Esc, fondo inerte).
 * El contenido solo se renderiza mientras esta abierto.
 */
@Component({
  selector: 'app-modal-dialog',
  template: `
    <dialog
      #dialog
      class="modal"
      [class.modal--lg]="size() === 'lg'"
      [attr.aria-labelledby]="titleId"
      (cancel)="onCancel($event)"
    >
      @if (open()) {
        <header class="modal__header">
          <h2 [id]="titleId" class="modal__title">{{ heading() }}</h2>
          <button type="button" class="modal__close" aria-label="Cerrar" (click)="closed.emit()">
            &times;
          </button>
        </header>
        <div class="modal__body">
          <ng-content />
        </div>
        <ng-content select="[modalFooter]" />
      }
    </dialog>
  `,
  styleUrl: './modal-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModalDialog {
  private static nextId = 0;

  readonly open = input.required<boolean>();
  readonly heading = input.required<string>();
  readonly size = input<'md' | 'lg'>('md');
  readonly closed = output();

  protected readonly titleId = `modal-title-${++ModalDialog.nextId}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.open() && !dialog.open) dialog.showModal();
      if (!this.open() && dialog.open) dialog.close();
    });
  }

  /** Esc: el padre decide (mantiene open como unica fuente de verdad). */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }
}
