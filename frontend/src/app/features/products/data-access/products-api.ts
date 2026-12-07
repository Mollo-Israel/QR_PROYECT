import { HttpClient, type HttpResourceRequest } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import type { CodeType, Product, ProductInput } from '../domain/product';

export interface ProductList {
  items: Product[];
}

/** Cliente HTTP de /api/v1/products. Los errores llegan como ApiError (interceptor). */
@Injectable({ providedIn: 'root' })
export class ProductsApi {
  readonly #http = inject(HttpClient);
  readonly #url = `${inject(API_BASE_URL)}/products`;

  /** Peticion para httpResource: el listado se recarga solo al cambiar la busqueda. */
  listRequest(search: string): HttpResourceRequest {
    const term = search.trim();
    return { url: this.#url, params: term ? { search: term } : {} };
  }

  create(input: ProductInput): Promise<Product> {
    return firstValueFrom(this.#http.post<Product>(this.#url, input));
  }

  update(id: number, input: ProductInput): Promise<Product> {
    return firstValueFrom(this.#http.put<Product>(`${this.#url}/${String(id)}`, input));
  }

  remove(id: number): Promise<void> {
    return firstValueFrom(this.#http.delete<void>(`${this.#url}/${String(id)}`));
  }

  /** Producto que ya tiene exactamente este codigo (para avisar apenas se escanea). */
  async findByCode(code: string): Promise<Product | undefined> {
    const { items } = await firstValueFrom(
      this.#http.get<ProductList>(this.#url, { params: { search: code } }),
    );
    return items.find((product) => product.code === code);
  }

  /** Pide al backend un codigo nuevo que no este en uso. */
  generateCode(type: CodeType): Promise<{ code: string; codeType: CodeType }> {
    return firstValueFrom(
      this.#http.get<{ code: string; codeType: CodeType }>(`${this.#url}/codes/generate`, {
        params: { type },
      }),
    );
  }
}
