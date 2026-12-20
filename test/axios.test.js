const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createStore } = require('../server');

test('browser Axios client connects all six pages to the running store', async t => {
  const server = createStore(':memory:');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;

  async function read(path) {
    const response = await fetch(origin + '/' + path);
    assert.equal(response.status, 200, path);
    return response.text();
  }

  for (const page of ['index', 'signup', 'login', 'cart', 'checkout', 'confirmation']) {
    const html = await read(page + '.html');
    assert.match(html, /axios\.min\.js[\s\S]*api\.js[\s\S]*app\.js/);
  }
  assert.equal(JSON.parse(await read('api/health')).status, 'ok');
  await read('assets/bootstrap/bootstrap.min.css');
  new vm.Script(await read('app.js'));

  let cookie = '';
  const browser = vm.createContext({
    location: { href: origin + '/', origin },
    URL, URLSearchParams, AbortController, AbortSignal, Blob, FormData, Headers,
    Response, Request, ReadableStream, TextEncoder, TextDecoder, Uint8Array,
    setTimeout, clearTimeout, queueMicrotask, console,
    fetch: async (input, options) => {
      const request = new Request(input, options);
      if (cookie) request.headers.set('Cookie', cookie);
      const response = await fetch(request);
      const next = response.headers.get('set-cookie');
      if (next) cookie = next.split(';')[0];
      return response;
    }
  });
  browser.window = browser;
  browser.self = browser;
  vm.runInContext(await read('assets/axios/axios.min.js'), browser);
  vm.runInContext(await read('api.js'), browser);
  vm.runInContext("storeClient.defaults.baseURL = location.origin + '/api/'", browser);
  const api = browser.api;
  assert.equal(browser.axios.VERSION, '1.22.0');
  assert.equal((await api('products')).length, 4);
  await assert.rejects(api('cart'), /Please log in first/);
  assert.equal(browser.location.href, 'login.html');

  const account = { name: 'Test User', email: 'demo@example.org', password: 'test-only-123' };
  await api('auth/signup', 'POST', account);
  assert.equal((await api('auth/me')).email, account.email);
  await api('cart/items', 'POST', { productId: 'bottle' });
  const cart = await api('cart/items/bottle', 'PATCH', { quantity: 2 });
  assert.equal(cart.total, 7100);
  await assert.rejects(api('cart/items/bottle', 'PATCH', { quantity: 0 }), /Quantity/);
  assert.equal((await api('cart/items/bottle', 'DELETE')).items.length, 0);
  await api('cart/items', 'POST', { productId: 'headphones' });
  const order = await api('orders', 'POST', {
    firstName: 'Test', lastName: 'User', email: account.email,
    city: 'Kot Addu', address: 'Example Street', postalCode: '34050'
  });
  assert.equal((await api('orders/' + order.id)).total, 12900);
  assert.equal((await api('cart')).items.length, 0);
  await api('auth/logout', 'POST');
  await api('auth/login', 'POST', account);
  assert.equal((await api('orders'))[0].id, order.id);
});
