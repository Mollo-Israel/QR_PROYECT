import {
  ChangeDetectionStrategy,
  Component,
  computed,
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

import { ProductsApi } from '../../data-access/products-api';
import {
  CODE_SOURCE_LABELS,
  CODE_TYPE_LABELS,
  type CodeCapture,
  type Product,
  PRODUCT_LIMITS,
} from '../../domain/product';
import { toProductSaveError } from '../../domain/product-errors';
import { CodeSymbol } from '../code-symbol/code-symbol';

type FormField = 'name' | 'quantity';

const notBlank = (control: AbstractControl<string>): ValidationErrors | null =>
  control.value.trim() ? null : { required: true };

const CLIENT_MESSAGES: Record<FormField, Record<string, string>> = {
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
};

/**
 * Formulario de producto. El codigo NO se escribe aqui: llega ya leido (alta) o es el del
 * producto (edicion). La persona completa el nombre y la cantidad.
 */
@Component({
  selector: 'app-product-form',
  imports: [ReactiveFormsModule, CodeSymbol],
  templateUrl: './product-form.html',
  styleUrl: './product-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductForm implements OnInit {
  /** Edicion: el producto existente. */
  readonly product = input<Product | null>(null);
  /** Alta: el codigo escaneado (o escrito) que no esta registrado. */
  readonly capture = input<CodeCapture | null>(null);

  readonly saved = output<Product>();
  readonly cancelled = output();
  /** Alta: volver al escaner para leer otro codigo. */
  readonly rescan = output();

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
  });

  /** Codigo con el que se guarda: el del producto o el leido. */
  protected readonly code = computed<CodeCapture>(() => {
    const product = this.product();
    return product ?? this.capture() ?? { code: '', codeType: 'QR_CODE', codeSource: 'MANUAL' };
  });

  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly preview = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly codeTypeLabels = CODE_TYPE_LABELS;
  protected readonly codeSourceLabels = CODE_SOURCE_LABELS;
  protected readonly limits = PRODUCT_LIMITS;

  ngOnInit(): void {
    const product = this.product();
    if (product) this.form.setValue({ name: product.name, quantity: product.quantity });
  }

  protected changeQuantity(delta: number): void {
    const current = Number(this.form.controls.quantity.value) || 0;
    const next = Math.min(PRODUCT_LIMITS.maxQuantity, Math.max(0, Math.trunc(current) + delta));
    this.form.controls.quantity.setValue(next);
    this.form.controls.quantity.markAsTouched();
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.formError.set(null);
    if (this.form.invalid || this.saving()) return;

    const { name, quantity } = this.form.getRawValue();
    const { code, codeType, codeSource } = this.code();
    const input = { name: name.trim(), quantity: Number(quantity), code, codeType, codeSource };

    this.saving.set(true);
    try {
      const current = this.product();
      this.saved.emit(
        current ? await this.#api.update(current.id, input) : await this.#api.create(input),
      );
    } catch (error) {
      const { fields, existingProduct, message } = toProductSaveError(error);
      if (fields.name) this.form.controls.name.setErrors({ server: fields.name });
      if (fields.quantity) this.form.controls.quantity.setErrors({ server: fields.quantity });
      // El codigo no se edita aqui: sus errores se muestran como mensaje general.
      this.formError.set(
        existingProduct
          ? `Este código ya está registrado en «${existingProduct.name}».`
          : (fields.code ?? message),
      );
    } finally {
      this.saving.set(false);
    }
  }

  /** Mensaje de error visible de un campo (solo despues de tocarlo). */
  protected errorOf(field: FormField): string | null {
    const control = this.form.controls[field];
    if (!control.errors || !control.touched) return null;
    const [key, value] = Object.entries(control.errors)[0] ?? [];
    if (key === 'server') return String(value);
    return (key && CLIENT_MESSAGES[field][key]) ?? 'Valor inválido';
  }
}
