import { HttpClient, type HttpResourceRequest } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.config';
import type { Product, ProductInput } from '../domain/product';

export interface ProductList {
  items: Product[];
}

type LookupResponse = { found: true; product: Product } | { found: false };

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

  /** Busca el producto con exactamente este codigo; null si no esta registrado. */
  async lookup(code: string): Promise<Product | null> {
    const result = await firstValueFrom(
      this.#http.get<LookupResponse>(`${this.#url}/lookup`, { params: { code } }),
    );
    return result.found ? result.product : null;
  }
}
