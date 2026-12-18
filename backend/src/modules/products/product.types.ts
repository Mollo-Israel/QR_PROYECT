import type { CodeSource, CodeType } from './product-code.js';

export interface Product {
  id: number;
  name: string;
  quantity: number;
  code: string;
  codeType: CodeType;
  codeSource: CodeSource;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Pick<Product, 'name' | 'quantity' | 'code' | 'codeType' | 'codeSource'>;
