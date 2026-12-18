// CI únicamente. Usar un proyecto Compose aislado, pues se recrean sus contenedores.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { randomUUID } from 'node:crypto';

assert.ok(
  process.env.GITHUB_ACTIONS === 'true' ||
    process.env.COMPOSE_PROJECT_NAME?.startsWith('qr-check-'),
  'Usa un proyecto de prueba aislado con COMPOSE_PROJECT_NAME=qr-check-... antes de recrear los contenedores.',
);

const compose = (...args) => execFileSync('docker', ['compose', ...args], { encoding: 'utf8' });
const port = (internal) => compose('port', 'frontend', internal).trim().split(':').at(-1);
const web = 'http://127.0.0.1:' + port('8080');
const mobile = 'https://127.0.0.1:' + port('8443');
const ca = compose('exec', '-T', 'frontend', 'cat', '/var/lib/qr-tls/qr-local.crt');

function request(url, method = 'GET', data) {
  return new Promise((resolve, reject) => {
    const send = url.startsWith('https:') ? https : http;
    // Una conexión abierta al contenedor anterior deja de ser válida después de down/up.
    const options = { method, ca, agent: false, headers: { 'Content-Type': 'application/json' } };
    const req = send(url, options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        if (res.statusCode >= 400)
          return reject(new Error(method + ' ' + url + ' ' + res.statusCode));
        resolve({
          body: Buffer.concat(chunks),
          type: res.headers['content-type'],
          status: res.statusCode,
        });
      });
    });
    req.on('error', reject);
    req.setTimeout(12000, () => req.destroy(new Error('Tiempo agotado en ' + url)));
    req.end(JSON.stringify(data));
  });
}

for (const origin of [web, mobile]) {
  for (const path of ['/', '/app/map', '/app/productos']) {
    assert.match((await request(origin + path)).body.toString(), /<app-root/);
  }
  assert.equal(JSON.parse((await request(origin + '/api/v1/health')).body).status, 'ok');
  assert.ok(Array.isArray(JSON.parse((await request(origin + '/api/v1/products')).body).items));
  assert.equal((await request(origin + '/qr-prueba.png')).type, 'image/png');
  const wasm = await request(origin + '/zxing/zxing_reader.wasm');
  assert.equal(wasm.type, 'application/wasm');
  assert.ok(WebAssembly.validate(wasm.body));
  console.log('Web, API y lector disponibles en', origin);
}

const code = 'CI-' + randomUUID();
const created = await request(mobile + '/api/v1/products', 'POST', {
  name: 'Prueba Docker',
  quantity: 1,
  code,
  codeType: 'QR_CODE',
  codeSource: 'SCANNED',
});
assert.equal(created.status, 201);
const { id } = JSON.parse(created.body);
compose('down');
compose('up', '-d', '--wait', '--wait-timeout', '120');
const result = await request(web + '/api/v1/products/lookup?code=' + code);
assert.equal(JSON.parse(result.body).product.id, id);
assert.equal((await request(mobile + '/api/v1/products/' + id, 'DELETE')).status, 204);
console.log('Datos y certificado conservados tras recrear los contenedores.');
