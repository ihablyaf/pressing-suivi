import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp } from './app.mjs';

async function setup(t, options = { demo: true }) {
  const instance = createApp(options);
  const server = instance.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    instance.close();
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  return async (path, { method = 'GET', token, body } = {}) => {
    const response = await fetch(url + path, {
      method,
      headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  };
}

const login = async (api, name, password = 'PressingDemo26!') =>
  api('/auth/login', { method: 'POST', body: { email: name + '@pressing.test', password } });
const register = (api, fields = {}) => api('/auth/register', { method: 'POST', body: {
  name: 'Nora Test', email: 'nora@pressing.test', password: 'MonMotDePasse42!', ...fields,
} });
const orderBody = { email: 'lina@pressing.test', items: 'Deux chemises', cents: 1800, due: '2030-04-20', requestId: 'test-depot-001' };
const createOrder = (api, token, fields = {}) => api('/orders', { method: 'POST', token, body: { ...orderBody, ...fields } });
const changeStatus = (api, token, id, status) => api('/orders/' + id + '/status', { method: 'PATCH', token, body: { status } });

test('inscription client, connexion et invalidation de la session', async t => {
  const api = await setup(t);
  assert.equal((await api('/orders')).status, 401);
  assert.equal((await register(api, { password: 'court' })).status, 400);
  const { status, data } = await register(api, { role: 'staff' });
  assert.equal(status, 201);
  assert.equal(data.user.role, 'client');
  assert.equal((await register(api)).status, 409);
  assert.equal((await login(api, 'nora', 'mauvais')).status, 401);
  assert.equal((await login(api, 'nora', 'MonMotDePasse42!')).status, 200);
  assert.deepEqual((await api('/orders', { token: data.token })).data, []);
  assert.equal((await api('/auth/logout', { method: 'POST', token: data.token })).status, 204);
  assert.equal((await api('/me', { token: data.token })).status, 401);
});

test('dépôt commerçant, lecture client et contrôle des droits', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const client = (await login(api, 'lina')).data.token;
  const other = (await login(api, 'adam')).data.token;
  assert.equal((await createOrder(api, client)).status, 403);
  const { status, data } = await createOrder(api, staff);
  assert.equal(status, 201);
  assert.equal(data.status, 0);
  assert.match(data.reference, /^PS-\d+$/);
  assert.equal((await api('/orders/' + data.id, { token: other })).status, 404);
  assert.equal((await changeStatus(api, client, data.id, 1)).status, 403);
  assert.ok((await api('/orders', { token: client })).data.some(order => order.id === data.id));
  assert.ok(!(await api('/orders', { token: other })).data.some(order => order.id === data.id));
});

test('validation du dépôt et rejeu sans doublon', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  for (const invalid of [{ due: '2030-02-30' }, { cents: -10 }, { items: '' }, { requestId: '' }, { cents: 18.5 }]) {
    assert.equal((await createOrder(api, staff, invalid)).status, 400);
  }
  assert.equal((await createOrder(api, staff, { email: 'inconnu@pressing.test' })).status, 404);
  const results = await Promise.all([createOrder(api, staff), createOrder(api, staff)]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 201]);
  assert.equal(results[0].data.id, results[1].data.id);
  assert.equal((await createOrder(api, staff, { cents: 1900 })).status, 409);
});

test('progression dans l’ordre et historique sans doublon', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const client = (await login(api, 'lina')).data.token;
  const order = (await createOrder(api, staff)).data;
  assert.equal((await changeStatus(api, staff, order.id, 2)).status, 409);
  for (const stage of [1, 1, 2, 3]) {
    assert.equal((await changeStatus(api, staff, order.id, stage)).status, 200);
  }
  assert.equal((await changeStatus(api, staff, order.id, 4)).status, 409);
  const detail = (await api('/orders/' + order.id, { token: client })).data;
  assert.equal(detail.status, 3);
  assert.deepEqual(detail.history.map(step => step.status), [0, 1, 2, 3]);
});

test('base vide hors démonstration et persistance après redémarrage', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'pressing-test-'));
  const file = join(directory, 'test.sqlite');
  try {
    const first = createApp({ file, staffEmail: 'camille@pressing.test', staffPassword: 'PressingDemo26!' });
    await t.test('premier démarrage', async () => {
      const server = first.app.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const base = 'http://127.0.0.1:' + server.address().port + '/api';
      try {
        const health = await (await fetch(base + '/health')).json();
        assert.equal(health.demo, false);
        assert.equal((await fetch(base + '/auth/register', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Lina', email: 'lina@pressing.test', password: 'PressingDemo26!' }),
        })).status, 201);
        const auth = await (await fetch(base + '/auth/login', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'camille@pressing.test', password: 'PressingDemo26!' }),
        })).json();
        const headers = { Authorization: 'Bearer ' + auth.token, 'Content-Type': 'application/json' };
        assert.deepEqual(await (await fetch(base + '/orders', { headers })).json(), []);
        assert.equal((await fetch(base + '/orders', { method: 'POST', headers, body: JSON.stringify(orderBody) })).status, 201);
      } finally {
        await new Promise(resolve => server.close(resolve));
        first.close();
      }
    });
    await t.test('réouverture', async sub => {
      const api = await setup(sub, { file });
      const { data } = await login(api, 'lina');
      const orders = await api('/orders', { token: data.token });
      assert.equal(orders.data.length, 1);
      assert.equal(orders.data[0].items, orderBody.items);
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
