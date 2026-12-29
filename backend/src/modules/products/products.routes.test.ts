import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createTestApp } from '../../test/test-app.js';
import type { Product } from './product.types.js';

type App = ReturnType<typeof createTestApp>;

interface ErrorBody {
  error: { code: string; details?: { fieldErrors?: Record<string, string[]> } & object };
}

// Supertest tipa el cuerpo como `any`; lo tipamos explicitamente en cada uso.
const product = (res: request.Response) => res.body as Product;
const items = (res: request.Response) => (res.body as { items: Product[] }).items;
const error = (res: request.Response) => (res.body as ErrorBody).error;
const generated = (res: request.Response) => res.body as { code: string; codeType: string };

const qrProduct = {
  name: 'Strawberry',
  quantity: 5,
  code: 'QR-8F3K2M9XQ7',
  codeType: 'QR_CODE',
  codeSource: 'GENERATED',
};

const barcodeProduct = {
  name: 'Galletas',
  quantity: 12,
  code: '051111407592',
  codeType: 'UPC_A',
  codeSource: 'SCANNED',
};

describe('API /api/v1/products', () => {
  let app: App;
  beforeEach(() => {
    app = createTestApp();
  });

  const create = (input: object) => request(app).post('/api/v1/products').send(input);

  it('crea un producto y lo devuelve con id y fechas', async () => {
    const res = await create(qrProduct);

    expect(res.status).toBe(201);
    expect(product(res)).toMatchObject({ id: 1, ...qrProduct });
    expect(product(res).createdAt).toEqual(expect.any(String));
  });

  it('normaliza espacios del nombre y del codigo', async () => {
    const res = await create({ ...qrProduct, name: '  Fresa  ', code: '  QR-1  ' });
    expect(product(res)).toMatchObject({ name: 'Fresa', code: 'QR-1' });
  });

  it('lista los productos y busca por nombre o codigo', async () => {
    await create(qrProduct);
    await create(barcodeProduct);

    const all = await request(app).get('/api/v1/products');
    expect(items(all)).toHaveLength(2);

    const byName = await request(app).get('/api/v1/products?search=galle');
    expect(items(byName).map((p) => p.name)).toEqual(['Galletas']);

    const byCode = await request(app).get('/api/v1/products?search=QR-8F3');
    expect(items(byCode)).toHaveLength(1);
  });

  it('trata los comodines de la busqueda como texto literal', async () => {
    await create(qrProduct);
    const res = await request(app).get('/api/v1/products?search=%25');
    expect(items(res)).toHaveLength(0);
  });

  it('obtiene, actualiza y elimina un producto', async () => {
    const created = product(await create(qrProduct));

    const fetched = await request(app).get(`/api/v1/products/${String(created.id)}`);
    expect(product(fetched).name).toBe('Strawberry');

    const updated = await request(app)
      .put(`/api/v1/products/${String(created.id)}`)
      .send({ ...qrProduct, name: 'Fresa', quantity: 9 });
    expect(updated.status).toBe(200);
    expect(product(updated)).toMatchObject({ name: 'Fresa', quantity: 9 });

    const removed = await request(app).delete(`/api/v1/products/${String(created.id)}`);
    expect(removed.status).toBe(204);

    const missing = await request(app).get(`/api/v1/products/${String(created.id)}`);
    expect(missing.status).toBe(404);
  });

  it('responde 409 si el codigo ya existe e indica el producto que lo usa', async () => {
    await create(qrProduct);
    const res = await create({ ...qrProduct, name: 'Otro' });

    expect(res.status).toBe(409);
    expect(error(res)).toMatchObject({
      code: 'CODE_ALREADY_EXISTS',
      details: { existingProduct: { id: 1, name: 'Strawberry' } },
    });
  });

  it('permite actualizar un producto conservando su propio codigo', async () => {
    const created = product(await create(qrProduct));
    const res = await request(app)
      .put(`/api/v1/products/${String(created.id)}`)
      .send(qrProduct);
    expect(res.status).toBe(200);
  });

  it('no permite cambiar el codigo por uno de otro producto', async () => {
    await create(qrProduct);
    const created = product(await create(barcodeProduct));
    const res = await request(app)
      .put(`/api/v1/products/${String(created.id)}`)
      .send({ ...barcodeProduct, code: qrProduct.code, codeType: 'QR_CODE' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['nombre vacio', { ...qrProduct, name: '   ' }, 'name'],
    ['cantidad negativa', { ...qrProduct, quantity: -1 }, 'quantity'],
    ['cantidad decimal', { ...qrProduct, quantity: 1.5 }, 'quantity'],
    [
      'EAN-13 con digito verificador erroneo',
      { ...barcodeProduct, codeType: 'EAN_13', code: '4006381333932' },
      'code',
    ],
    ['tipo de codigo desconocido', { ...qrProduct, codeType: 'PDF417' }, 'codeType'],
  ])('valida la entrada: %s', async (_case, input, field) => {
    const res = await create(input);
    expect(res.status).toBe(400);
    expect(error(res).details?.fieldErrors).toHaveProperty(field);
  });

  it('busca por codigo exacto: encontrado o no', async () => {
    await create(qrProduct);

    const found = await request(app).get(`/api/v1/products/lookup?code=${qrProduct.code}`);
    expect(found.status).toBe(200);
    expect(found.body).toMatchObject({ found: true, product: { name: 'Strawberry' } });

    const partial = await request(app).get('/api/v1/products/lookup?code=QR-8F3');
    expect(partial.body).toEqual({ found: false });

    expect((await request(app).get('/api/v1/products/lookup')).status).toBe(400);
  });

  it('responde 404 al editar o eliminar un producto inexistente', async () => {
    expect((await request(app).put('/api/v1/products/99').send(qrProduct)).status).toBe(404);
    expect((await request(app).delete('/api/v1/products/99')).status).toBe(404);
  });

  it('responde 400 con un id invalido', async () => {
    expect((await request(app).get('/api/v1/products/abc')).status).toBe(400);
  });

  it.each([
    ['QR_CODE', /^QR-[0-9A-Z]{10}$/],
    ['EAN_13', /^20\d{11}$/],
  ])('genera un codigo %s nuevo', async (type, pattern) => {
    const res = await request(app).get(`/api/v1/products/codes/generate?type=${type}`);
    expect(res.status).toBe(200);
    expect(generated(res).code).toMatch(pattern);
    expect(generated(res).codeType).toBe(type);
  });

  it('rechaza generar un tipo no soportado', async () => {
    const res = await request(app).get('/api/v1/products/codes/generate?type=CODE_39');
    expect(res.status).toBe(400);
  });
});
