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

test('tarifs publics et calcul du total par le serveur', async t => {
  const api = await setup(t);
  const catalog = await api('/catalog');
  assert.equal(catalog.status, 200);
  assert.ok(catalog.data.some(item => item.id === 'chemise'));
  const staff = (await login(api, 'camille')).data.token;
  const selection = [{ id: 'chemise', quantity: 2 }, { id: 'manteau', quantity: 1 }];
  const made = await createOrder(api, staff, { selection, cents: 1 });
  assert.equal(made.status, 201);
  assert.equal(made.data.cents, 2400);
  assert.deepEqual(made.data.lines.map(line => line.quantity), [2, 1]);
  assert.equal((await createOrder(api, staff, { selection })).status, 200);
  for (const bad of [[], [{ id: 'absent', quantity: 1 }], [{ id: 'chemise', quantity: 21 }], [selection[0], selection[0]]]) {
    assert.equal((await createOrder(api, staff, { selection: bad })).status, 400);
  }
});

test('demande de dépôt, validation par le commerçant et conversion unique en commande', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const lina = (await login(api, 'lina')).data.token;
  const adam = (await login(api, 'adam')).data.token;
  const request = (token, body) => api('/appointments', { method: 'POST', token, body });
  const input = { date: '2090-08-10', slot: 'morning', note: 'Deux chemises' };
  assert.equal((await request(lina, { ...input, date: '2090-02-30' })).status, 400);
  assert.equal((await request(staff, input)).status, 403);
  const booking = await request(lina, input);
  assert.equal(booking.status, 201);
  assert.equal((await request(lina, input)).data.id, booking.data.id);
  assert.equal((await api('/appointments', { token: adam })).data.length, 0);
  const path = '/appointments/' + booking.data.id;
  const update = (token, status) => api(path, { method: 'PATCH', token, body: { status } });
  assert.equal((await update(adam, 'cancelled')).status, 404);
  assert.equal((await update(lina, 'confirmed')).status, 403);
  assert.equal((await createOrder(api, staff, { appointmentId: booking.data.id })).status, 409);
  assert.equal((await update(staff, 'confirmed')).data.status, 'confirmed');
  assert.equal((await createOrder(api, staff, { appointmentId: booking.data.id, email: 'adam@pressing.test' })).status, 409);
  assert.equal((await createOrder(api, staff, { appointmentId: booking.data.id })).status, 400);
  const linked = { appointmentId: booking.data.id, due: '2090-08-11' };
  const order = await createOrder(api, staff, linked);
  assert.equal(order.status, 201);
  assert.equal((await createOrder(api, staff, linked)).data.id, order.data.id);
  assert.equal((await createOrder(api, staff, { ...linked, requestId: 'test-depot-002' })).status, 409);
  const [received] = (await api('/appointments', { token: lina })).data;
  assert.equal(received.status, 'completed');
  assert.equal(received.orderId, order.data.id);
  const second = await request(lina, { ...input, slot: 'afternoon' });
  const secondPath = '/appointments/' + second.data.id;
  assert.equal((await api(secondPath, { method: 'PATCH', token: staff, body: { status: 'confirmed' } })).status, 200);
  assert.equal((await api(secondPath, { method: 'PATCH', token: lina, body: { status: 'cancelled' } })).data.status, 'cancelled');
});

test('l’enregistrement d’un règlement est réservé au commerçant et ne se duplique pas', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const client = (await login(api, 'lina')).data.token;
  const order = (await createOrder(api, staff)).data;
  const path = '/orders/' + order.id + '/payment';
  const pay = (token, method) => api(path, { method: 'POST', token, body: { method } });
  assert.equal((await pay(client, 'cash')).status, 403);
  assert.equal((await pay(staff, 'inconnu')).status, 400);
  const paid = await pay(staff, 'cash');
  assert.equal(paid.status, 201);
  assert.equal(paid.data.payment.method, 'cash');
  assert.deepEqual((await pay(staff, 'cash')).data.payment, paid.data.payment);
  assert.equal((await pay(staff, 'card')).status, 409);
  assert.deepEqual((await api('/orders/' + order.id, { token: client })).data.payment, paid.data.payment);
});

test('le propriétaire modifie le catalogue sans modifier un dépôt existant', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const client = (await login(api, 'lina')).data.token;
  const selection = [{ id: 'chemise', quantity: 2 }];
  const catalogPath = '/operations/catalog/chemise';
  assert.equal((await api('/operations/catalog', { token: client })).status, 403);
  const original = await createOrder(api, staff, { selection, expectedCents: 900 });
  assert.equal(original.status, 201);
  const patch = (cents, active) => api(catalogPath, { method: 'PATCH', token: staff, body: { cents, active } });
  assert.equal((await patch(0, true)).status, 400);
  assert.equal((await patch(600, true)).status, 200);
  const estimate = body => api('/estimates', { method: 'POST', body: { selection: body } });
  assert.equal((await estimate(selection)).data.cents, 1200);
  assert.equal((await createOrder(api, staff, { selection, expectedCents: 900, requestId: 'nouveau-prix-001' })).status, 409);
  assert.equal((await patch(600, false)).status, 200);
  assert.equal((await estimate(selection)).status, 400);
  assert.equal((await createOrder(api, staff, { selection, expectedCents: 900 })).data.cents, 900);
  assert.equal((await api('/orders/' + original.data.id, { token: client })).data.lines[0].unitCents, 450);
});

test('la capacité limite les confirmations et se libère après annulation', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const lina = (await login(api, 'lina')).data.token;
  const adam = (await login(api, 'adam')).data.token;
  const date = '2090-09-10';
  const capacity = body => api('/operations/capacity', { method: 'PATCH', token: staff, body });
  assert.equal((await capacity({ morning: -1, afternoon: 3 })).status, 400);
  assert.equal((await capacity({ morning: 1, afternoon: 0 })).status, 200);
  const book = (token, slot) => api('/appointments', { method: 'POST', token, body: { date, slot, note: 'Un pantalon' } });
  assert.equal((await book(lina, 'afternoon')).status, 409);
  const first = (await book(lina, 'morning')).data;
  const second = (await book(adam, 'morning')).data;
  const update = (id, status, token) => api('/appointments/' + id, { method: 'PATCH', token, body: { status } });
  assert.equal((await update(first.id, 'confirmed', staff)).status, 200);
  assert.equal((await update(second.id, 'confirmed', staff)).status, 409);
  const availability = async () => (await api('/availability?date=' + date, { token: lina })).data.find(period => period.slot === 'morning').remaining;
  assert.equal(await availability(), 0);
  assert.equal((await update(first.id, 'cancelled', lina)).status, 200);
  assert.equal(await availability(), 1);
  assert.equal((await update(second.id, 'confirmed', staff)).status, 200);
});

test('notifications privées et bilan calculé à partir des règlements', async t => {
  const api = await setup(t);
  const staff = (await login(api, 'camille')).data.token;
  const client = (await login(api, 'lina')).data.token;
  const other = (await login(api, 'adam')).data.token;
  assert.equal((await api('/operations/report', { token: client })).status, 403);
  const order = (await createOrder(api, staff, { selection: [{ id: 'pantalon', quantity: 2 }] })).data;
  assert.equal((await changeStatus(api, staff, order.id, 1)).status, 200);
  assert.equal((await api('/orders/' + order.id + '/payment', { method: 'POST', token: staff, body: { method: 'card' } })).status, 201);
  const feed = async token => (await api('/notifications', { token })).data;
  const events = await feed(client);
  assert.deepEqual(events.entries.map(event => event.kind), ['payment', 'order_1', 'order_created']);
  assert.equal(events.unread, 3);
  assert.equal((await feed(other)).unread, 0);
  assert.equal((await api('/notifications/read', { method: 'POST', token: other, body: { through: events.entries[0].id } })).status, 204);
  assert.equal((await feed(client)).unread, 3);
  assert.equal((await api('/notifications/read', { method: 'POST', token: client, body: { through: events.entries[0].id } })).status, 204);
  assert.equal((await feed(client)).unread, 0);
  const report = await api('/operations/report?days=7', { token: staff });
  assert.equal(report.status, 200);
  assert.deepEqual(report.data.revenue, [{ method: 'card', count: 1, cents: 1400 }]);
  assert.deepEqual(report.data.volume, [{ label: 'Pantalon', quantity: 2 }]);
});
