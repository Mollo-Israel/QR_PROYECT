import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  type OnInit,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { map } from 'rxjs';

import { ModalDialog } from '../../../../shared/ui/modal-dialog/modal-dialog';
import { ProductsApi } from '../../data-access/products-api';
import {
  CODE_SOURCE_LABELS,
  CODE_TYPE_LABELS,
  type CodeSource,
  type CodeType,
  GENERATED_CODE_TYPE,
  inferBarcodeType,
  type Product,
  PRODUCT_LIMITS,
  type RegisterKind,
  registerKindOf,
} from '../../domain/product';
import { type ProductField, toProductSaveError } from '../../domain/product-errors';
import { CodeScanner, type ScanResult } from '../code-scanner/code-scanner';
import { CodeSymbol } from '../code-symbol/code-symbol';

const notBlank = (control: AbstractControl<string>): ValidationErrors | null =>
  control.value.trim() ? null : { required: true };

const CLIENT_MESSAGES: Record<ProductField, Record<string, string>> = {
  name: {
    required: 'El nombre es obligatorio',
    maxlength: `Máximo ${String(PRODUCT_LIMITS.nameMaxLength)} caracteres`,
  },
  quantity: {
    required: 'La cantidad es obligatoria',
    min: 'La cantidad no puede ser negativa',
    max: `La cantidad máxima es ${String(PRODUCT_LIMITS.maxQuantity)}`,
    pattern: 'La cantidad debe ser un número entero',
  },
  code: { required: 'Escanea, genera o escribe el código del producto' },
};

/** Formulario de alta/edicion. El codigo se escanea, se genera o se escribe a mano. */
@Component({
  selector: 'app-product-form',
  imports: [ReactiveFormsModule, CodeScanner, CodeSymbol, ModalDialog],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductForm implements OnInit {
  /** Producto a editar; null para crear uno nuevo. */
  readonly product = input<Product | null>(null);
  readonly saved = output<Product>();
  readonly cancelled = output();

  readonly #api = inject(ProductsApi);

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(PRODUCT_LIMITS.nameMaxLength)],
    }),
    quantity: new FormControl<number | null>(1, {
      validators: [
        Validators.required,
        Validators.min(0),
        Validators.max(PRODUCT_LIMITS.maxQuantity),
        Validators.pattern(/^\d+$/),
      ],
    }),
    code: new FormControl('', { nonNullable: true, validators: [notBlank] }),
  });

  protected readonly kind = signal<RegisterKind>('QR');
  protected readonly codeType = signal<CodeType>('QR_CODE');
  protected readonly codeSource = signal<CodeSource>('MANUAL');

  protected readonly scannerOpen = signal(false);
  protected readonly generating = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  /** Producto que ya usa el codigo actual (aviso inmediato al escanear o al guardar). */
  protected readonly codeOwner = signal<{ id: number; name: string } | null>(null);

  protected readonly preview = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly codeTypeLabels = CODE_TYPE_LABELS;
  protected readonly codeSourceLabels = CODE_SOURCE_LABELS;
  protected readonly limits = PRODUCT_LIMITS;

  ngOnInit(): void {
    const product = this.product();
    if (!product) return;
    this.form.setValue({ name: product.name, quantity: product.quantity, code: product.code });
    this.kind.set(registerKindOf(product.codeType));
    this.codeType.set(product.codeType);
    this.codeSource.set(product.codeSource);
  }

  protected setKind(kind: RegisterKind): void {
    if (kind === this.kind()) return;
    this.kind.set(kind);
    // Un codigo escaneado o generado pertenece a su tipo: al cambiar de tipo se descarta.
    if (this.codeSource() === 'MANUAL') {
      this.#applyManualCodeType();
    } else {
      this.#setCode('', 'MANUAL', kind === 'QR' ? 'QR_CODE' : 'EAN_13');
    }
  }

  protected changeQuantity(delta: number): void {
    const current = Number(this.form.controls.quantity.value) || 0;
    const next = Math.min(PRODUCT_LIMITS.maxQuantity, Math.max(0, Math.trunc(current) + delta));
    this.form.controls.quantity.setValue(next);
    this.form.controls.quantity.markAsTouched();
  }

  protected onCodeTyped(): void {
    this.codeSource.set('MANUAL');
    this.codeOwner.set(null);
    this.#applyManualCodeType();
  }

  protected onScanned(result: ScanResult): void {
    this.scannerOpen.set(false);
    this.kind.set(registerKindOf(result.codeType));
    this.#setCode(result.code, 'SCANNED', result.codeType);
    void this.#checkCodeOwner(result.code);
  }

  protected async generate(): Promise<void> {
    this.generating.set(true);
    this.formError.set(null);
    try {
      const { code, codeType } = await this.#api.generateCode(GENERATED_CODE_TYPE[this.kind()]);
      this.#setCode(code, 'GENERATED', codeType);
    } catch (error) {
      this.formError.set(toProductSaveError(error).message);
    } finally {
      this.generating.set(false);
    }
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.formError.set(null);
    if (this.form.invalid || this.saving()) return;

    const { name, quantity, code } = this.form.getRawValue();
    const input = {
      name: name.trim(),
      quantity: Number(quantity),
      code: code.trim(),
      codeType: this.codeType(),
      codeSource: this.codeSource(),
    };

    this.saving.set(true);
    try {
      const current = this.product();
      this.saved.emit(
        current ? await this.#api.update(current.id, input) : await this.#api.create(input),
      );
    } catch (error) {
      const { fields, existingProduct, message } = toProductSaveError(error);
      for (const [field, fieldMessage] of Object.entries(fields)) {
        this.form.controls[field as ProductField].setErrors({ server: fieldMessage });
      }
      this.codeOwner.set(existingProduct);
      this.formError.set(message);
    } finally {
      this.saving.set(false);
    }
  }

  /** Mensaje de error visible de un campo (solo despues de tocarlo). */
  protected errorOf(field: ProductField): string | null {
    const control = this.form.controls[field];
    if (!control.errors || !control.touched) return null;
    const [key, value] = Object.entries(control.errors)[0] ?? [];
    if (key === 'server') return String(value);
    return (key && CLIENT_MESSAGES[field][key]) ?? 'Valor inválido';
  }

  #setCode(code: string, source: CodeSource, codeType: CodeType): void {
    this.form.controls.code.setValue(code);
    this.form.controls.code.markAsTouched();
    this.codeSource.set(source);
    this.codeType.set(codeType);
    this.codeOwner.set(null);
  }

  #applyManualCodeType(): void {
    const code = this.form.controls.code.value.trim();
    this.codeType.set(this.kind() === 'QR' ? 'QR_CODE' : inferBarcodeType(code));
  }

  async #checkCodeOwner(code: string): Promise<void> {
    try {
      const owner = await this.#api.findByCode(code);
      const isSelf = owner?.id === this.product()?.id;
      // Ignora la respuesta si el codigo cambio mientras se consultaba.
      if (owner && !isSelf && this.form.controls.code.value === code) {
        this.codeOwner.set({ id: owner.id, name: owner.name });
      }
    } catch {
      // Solo es un aviso anticipado: al guardar, el backend vuelve a validar.
    }
  }
}
