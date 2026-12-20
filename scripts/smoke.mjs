import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.STORE_URL || 'http://127.0.0.1:3000';
const email = process.env.SMOKE_EMAIL || randomUUID() + '@example.org';
const password = 'classroom-' + email;
let cookie = '';

async function call(path, method = 'GET', body, status = 200) {
  const response = await fetch(base + '/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
  const result = await response.json();
  assert.equal(response.status, status, path + ' ' + JSON.stringify(result));
  if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
  return result;
}

assert.equal((await call('health')).status, 'ok');
assert.match(await (await fetch(base)).text(), /axios\.min\.js/);
assert.equal((await fetch(base + '/assets/axios/axios.min.js')).status, 200);
assert.ok((await call('products')).length > 0);
await call('products', 'POST', {}, 403);

if (process.argv.includes('--verify-restart')) {
  await call('auth/login', 'POST', { email, password });
  assert.equal((await call('orders'))[0].total, 7100);
  console.log('SQLite order survived container replacement.');
} else {
  await call('auth/signup', 'POST', { name: 'CI Customer', email, password }, 201);
  await call('cart/items', 'POST', { productId: 'bottle', quantity: 2 }, 201);
  const order = await call('orders', 'POST', {
    firstName: 'CI', lastName: 'Customer', email,
    address: 'Demo Road', city: 'Kot Addu', postalCode: '34050'
  }, 201);
  assert.equal(order.total, 7100);
  assert.equal((await call('cart')).items.length, 0);
  console.log('Storefront, API and checkout passed.');
}
