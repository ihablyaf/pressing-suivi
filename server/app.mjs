import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { catalog, priceLines, sameSelection } from './catalog.mjs';
import { installOperations, validSlot } from './operations.mjs';

const stages = ['Déposée', 'En traitement', 'Prête', 'Retirée'];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const digest = token => createHash('sha256').update(token).digest('hex');
const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const dateOnly = value => value.toISOString().slice(0, 10);
const today = () => dateOnly(new Date());
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+parsed) && dateOnly(parsed) === value;
}

function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}

function validPassword(password, stored) {
  const expected = Buffer.from(stored.split(':')[1], 'hex');
  const actual = scryptSync(password, stored.split(':')[0], 64);
  return timingSafeEqual(actual, expected);
}

function publicUser({ id, name, email, role }) {
  return { id, name, email, role };
}

export function createApp({ file = ':memory:', demo = false, staffEmail, staffPassword } = {}) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('client','staff'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS orders (
      number INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL,
      client_id TEXT NOT NULL REFERENCES users(id), items TEXT NOT NULL,
      cents INTEGER NOT NULL, due TEXT NOT NULL, status INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL, history TEXT NOT NULL, request_id TEXT UNIQUE
    );
    CREATE TABLE IF NOT EXISTS appointments (
      id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES users(id),
      date TEXT NOT NULL, slot TEXT NOT NULL, note TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', created TEXT NOT NULL,
      order_id TEXT UNIQUE REFERENCES orders(id)
    );
    CREATE TABLE IF NOT EXISTS order_lines (
      order_id TEXT PRIMARY KEY REFERENCES orders(id), lines TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payments (
      order_id TEXT PRIMARY KEY REFERENCES orders(id), method TEXT NOT NULL, paid_at TEXT NOT NULL
    );
  `);

  function addUser(name, email, password, role) {
    const id = randomUUID();
    db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?)').run(id, name, email, passwordHash(password), role);
    return { id, name, email, role };
  }

  if (staffEmail && staffPassword && !db.prepare('SELECT 1 FROM users WHERE role = ?').get('staff')) {
    if (!emailPattern.test(staffEmail) || staffPassword.length < 12) throw new Error('Compte commerçant invalide (12 caractères minimum).');
    addUser('Camille', staffEmail.toLowerCase(), staffPassword, 'staff');
  }

  if (demo && !db.prepare('SELECT 1 FROM users WHERE email = ?').get('camille@pressing.test')) {
    db.exec('BEGIN');
    try {
      addUser('Camille', 'camille@pressing.test', 'PressingDemo26!', 'staff');
      const lina = addUser('Lina Martin', 'lina@pressing.test', 'PressingDemo26!', 'client');
      const adam = addUser('Adam Leroy', 'adam@pressing.test', 'PressingDemo26!', 'client');
      const insert = db.prepare('INSERT INTO orders (id, client_id, items, cents, due, status, created, history) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      const now = new Date();
      const date = days => dateOnly(new Date(+now + days * 86400000));
      [
        [adam.id, 'Veste · pantalon', 2150, 1, 3],
        [lina.id, '2 chemises · manteau', 1800, 0, 2],
        [adam.id, 'Doudoune', 2400, 1, 1],
        [lina.id, 'Pull en laine', 950, 2, 0],
      ].forEach(([client, items, cents, days, status], index) => {
        const history = stages.slice(0, status + 1).map((_, step) => ({
          status: step, at: new Date(+now - (10 - index - step) * 3600000).toISOString(),
        }));
        insert.run(randomUUID(), client, items, cents, date(days), status, history[0].at, JSON.stringify(history));
      });
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const operations = installOperations(db);
  const catalogOptions = db.prepare('SELECT cents, active FROM catalog_options WHERE id = ?');
  const getCatalog = () => catalog.map(item => {
    const settings = catalogOptions.get(item.id);
    return { ...item, cents: settings?.cents ?? item.cents, active: settings ? Boolean(settings.active) : true };
  });
  const activeCatalog = () => getCatalog().filter(item => item.active);
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '16kb' }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const origin = req.get('origin');
    if (origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.vary('Origin');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  const fail = (res, code, message) => res.status(code).json({ message });
  const demoHash = passwordHash(randomUUID());
  const authAttempts = new Map();
  function limitAuth(req, res, next) {
    const now = Date.now();
    for (const [key, value] of authAttempts) {
      if (value.until <= now) authAttempts.delete(key);
    }
    const window = authAttempts.get(req.ip) ?? { until: now + 60000, count: 0 };
    window.count++;
    authAttempts.set(req.ip, window);
    if (window.count > 25) return fail(res, 429, 'Patientez une minute avant de réessayer.');
    next();
  }

  function startSession(user, res, status = 200) {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), user.id, Date.now() + 7 * 86400000);
    res.status(status).json({ token, user: publicUser(user) });
  }

  app.get('/api/health', (_req, res) => res.json({ ok: true, demo }));
  app.get('/api/catalog', (_req, res) => res.json(activeCatalog()));
  app.post('/api/estimates', (req, res) => {
    const estimate = priceLines(req.body?.selection, activeCatalog());
    if (!estimate) return fail(res, 400, 'Vérifiez la sélection et la disponibilité des articles.');
    res.json(estimate);
  });
  app.post('/api/auth/register', limitAuth, (req, res) => {
    const name = clean(req.body?.name, 80);
    const email = clean(req.body?.email, 254).toLowerCase();
    const password = req.body?.password;
    if (name.length < 2 || !emailPattern.test(email) || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return fail(res, 400, 'Renseignez votre nom, un e-mail valide et un mot de passe de 8 à 128 caractères.');
    }
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return fail(res, 409, 'Un compte existe déjà avec cet e-mail.');
    startSession(addUser(name, email, password, 'client'), res, 201);
  });
  app.post('/api/auth/login', limitAuth, (req, res) => {
    const email = clean(req.body?.email, 254).toLowerCase();
    const password = req.body?.password;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (typeof password !== 'string' || password.length > 128 || !validPassword(password, user?.password ?? demoHash) || !user) {
      return fail(res, 401, 'E-mail ou mot de passe incorrect.');
    }
    startSession(user, res);
  });
  app.use('/api', (req, res, next) => {
    const token = req.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1];
    if (!token) return fail(res, 401, 'Connectez-vous pour continuer.');
    req.tokenHash = digest(token);
    req.user = db.prepare(`
      SELECT u.* FROM users u JOIN sessions s ON u.id = s.user_id
      WHERE s.token = ? AND s.expires > ?
    `).get(req.tokenHash, Date.now());
    if (!req.user) return fail(res, 401, 'Votre session a expiré. Reconnectez-vous.');
    next();
  });

  function staff(req, res, next) {
    if (req.user.role !== 'staff') return fail(res, 403, 'Cet écran est réservé au commerçant.');
    next();
  }
  operations.mount(app, { staff, fail, validDate, today, getCatalog, baseCatalog: catalog });

  const orderQuery = `SELECT o.*, u.name AS clientName, u.email AS clientEmail,
    l.lines, p.method, p.paid_at AS paidAt
    FROM orders o JOIN users u ON u.id = o.client_id
    LEFT JOIN order_lines l ON l.order_id = o.id LEFT JOIN payments p ON p.order_id = o.id`;
  const byId = db.prepare(orderQuery + ' WHERE o.id = ?');
  const formatOrder = order => ({
    id: order.id, reference: 'PS-' + String(order.number).padStart(4, '0'),
    clientName: order.clientName, clientEmail: order.clientEmail, items: order.items,
    cents: order.cents, due: order.due, status: order.status, created: order.created,
    history: JSON.parse(order.history), lines: order.lines ? JSON.parse(order.lines) : [],
    payment: order.paidAt ? { method: order.method, at: order.paidAt } : null,
  });
  const appointmentQuery = `SELECT a.id, a.client_id, a.date, a.slot, a.note, a.status, a.created,
    a.order_id AS orderId, u.name AS clientName, u.email AS clientEmail
    FROM appointments a JOIN users u ON u.id = a.client_id`;
  const appointmentById = db.prepare(appointmentQuery + ' WHERE a.id = ?');
  const appointmentView = ({ client_id, ...data }) => data;
  app.get('/api/appointments', (req, res) => {
    const rows = req.user.role === 'staff'
      ? db.prepare(appointmentQuery + ' ORDER BY a.date, a.created DESC').all()
      : db.prepare(appointmentQuery + ' WHERE a.client_id = ? ORDER BY a.created DESC').all(req.user.id);
    res.json(rows.map(appointmentView));
  });
  app.post('/api/appointments', (req, res) => {
    if (req.user.role !== 'client') return fail(res, 403, 'Cette action est réservée au client.');
    const { date, slot } = req.body ?? {};
    const note = clean(req.body?.note, 300);
    if (!validDate(date) || date < today() || !validSlot(slot) || !note) {
      return fail(res, 400, 'Choisissez une date à venir, un créneau et décrivez les vêtements.');
    }
    const repeated = db.prepare(`SELECT id, note FROM appointments WHERE client_id = ? AND date = ? AND slot = ?
      AND status IN ('pending','confirmed')`).get(req.user.id, date, slot);
    if (repeated) {
      if (repeated.note !== note) return fail(res, 409, 'Vous avez déjà une demande active pour ce créneau.');
      return res.json(appointmentView(appointmentById.get(repeated.id)));
    }
    if (!operations.remaining(date).some(period => period.slot === slot && period.remaining > 0)) {
      return fail(res, 409, 'Ce créneau est complet. Choisissez une autre date ou demi-journée.');
    }
    const id = randomUUID();
    db.prepare('INSERT INTO appointments (id, client_id, date, slot, note, created) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, req.user.id, date, slot, note, new Date().toISOString());
    res.status(201).json(appointmentView(appointmentById.get(id)));
  });
  app.patch('/api/appointments/:id', (req, res) => {
    const row = appointmentById.get(req.params.id);
    const merchant = req.user.role === 'staff';
    if (!row || (!merchant && row.client_id !== req.user.id)) return fail(res, 404, 'Demande introuvable.');
    const status = req.body?.status;
    const allowed = merchant ? ['confirmed', 'rejected'] : ['cancelled'];
    if (!allowed.includes(status)) return fail(res, 403, 'Cette action n’est pas disponible pour votre compte.');
    if (status === row.status) return res.json(appointmentView(row));
    if (row.status !== 'pending' && (row.status !== 'confirmed' || status !== 'cancelled')) {
      return fail(res, 409, 'Cette demande a déjà été traitée.');
    }
    if (status === 'confirmed' && row.date < today()) return fail(res, 409, 'Ce créneau est déjà passé.');
    const change = status === 'confirmed' ? operations.confirm.run(row.id)
      : db.prepare('UPDATE appointments SET status = ? WHERE id = ? AND status = ?').run(status, row.id, row.status);
    if (!change.changes) return fail(res, 409, status === 'confirmed' ? 'Ce créneau est complet ou a déjà été traité.' : 'Cette demande a déjà été traitée.');
    res.json(appointmentView(appointmentById.get(row.id)));
  });
  app.get('/api/me', (req, res) => res.json(publicUser(req.user)));
  app.post('/api/auth/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(req.tokenHash);
    res.sendStatus(204);
  });
  app.get('/api/orders', (req, res) => {
    const orders = req.user.role === 'staff'
      ? db.prepare(orderQuery + ' ORDER BY o.number DESC').all()
      : db.prepare(orderQuery + ' WHERE o.client_id = ? ORDER BY o.number DESC').all(req.user.id);
    res.json(orders.map(formatOrder));
  });
  app.get('/api/orders/:id', (req, res) => {
    const order = byId.get(req.params.id);
    if (!order || (req.user.role !== 'staff' && order.client_id !== req.user.id)) return fail(res, 404, 'Commande introuvable.');
    res.json(formatOrder(order));
  });
  app.post('/api/orders', staff, (req, res) => {
    const selection = req.body?.selection;
    const manualItems = clean(req.body?.items, 300);
    const email = clean(req.body?.email, 254).toLowerCase();
    const { cents: manualCents, due, requestId, appointmentId, expectedCents } = req.body ?? {};
    if (selection !== undefined && !priceLines(selection)) return fail(res, 400, 'Vérifiez les articles et les quantités.');
    if (!emailPattern.test(email) || (selection === undefined &&
        (!manualItems || !Number.isInteger(manualCents) || manualCents < 1 || manualCents > 1000000)) ||
        !validDate(due) || (appointmentId !== undefined && (typeof appointmentId !== 'string' || !appointmentId)) ||
        typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{12,80}$/.test(requestId)) {
      return fail(res, 400, 'Vérifiez l’e-mail, les vêtements, le prix et la date de retrait.');
    }
    const client = db.prepare('SELECT id FROM users WHERE email = ? AND role = ?').get(email, 'client');
    if (!client) return fail(res, 404, 'Aucun compte client avec cet e-mail. Demandez au client de s’inscrire.');
    const existing = db.prepare('SELECT * FROM orders WHERE request_id = ?').get(requestId);
    if (existing) {
      const storedOrder = byId.get(existing.id);
      const storedAppointment = db.prepare('SELECT id FROM appointments WHERE order_id = ?').get(existing.id);
      const matchingItems = selection === undefined
        ? !storedOrder.lines && existing.items === manualItems && existing.cents === manualCents
        : storedOrder.lines && sameSelection(selection, JSON.parse(storedOrder.lines));
      if (existing.client_id !== client.id || !matchingItems || existing.due !== due || storedAppointment?.id !== appointmentId) {
        return fail(res, 409, 'Ce brouillon correspond à un dépôt déjà enregistré. Vérifiez vos commandes.');
      }
      return res.json(formatOrder(byId.get(existing.id)));
    }
    const pricing = selection === undefined ? null : priceLines(selection, activeCatalog());
    if (selection !== undefined && !pricing) return fail(res, 400, 'Vérifiez la sélection et la disponibilité des articles.');
    if (pricing && expectedCents !== undefined && expectedCents !== pricing.cents) {
      return fail(res, 409, 'Les tarifs ont changé. Actualisez le catalogue avant de valider.');
    }
    const items = pricing?.items ?? manualItems;
    const cents = pricing?.cents ?? manualCents;
    const appointment = appointmentId ? appointmentById.get(appointmentId) : null;
    if (appointmentId && (!appointment || appointment.client_id !== client.id || appointment.status !== 'confirmed')) {
      return fail(res, 409, 'Cette demande doit être confirmée et liée à ce client.');
    }
    if (appointment && due < appointment.date) {
      return fail(res, 400, 'Le retrait ne peut pas précéder le rendez-vous de dépôt.');
    }
    const id = randomUUID();
    const at = new Date().toISOString();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`INSERT INTO orders (id, client_id, items, cents, due, created, history, request_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(id, client.id, items, cents, due, at, JSON.stringify([{ status: 0, at }]), requestId);
      if (pricing) db.prepare('INSERT INTO order_lines VALUES (?, ?)').run(id, JSON.stringify(pricing.lines));
      if (appointment) {
        const changed = db.prepare("UPDATE appointments SET order_id = ?, status = 'completed' WHERE id = ? AND status = 'confirmed'")
          .run(id, appointment.id);
        if (!changed.changes) {
          db.exec('ROLLBACK');
          return fail(res, 409, 'La demande a déjà été traitée. Actualisez la liste.');
        }
      }
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    res.status(201).json(formatOrder(byId.get(id)));
  });
  app.post('/api/orders/:id/payment', staff, (req, res) => {
    const order = byId.get(req.params.id);
    const method = req.body?.method;
    if (!order) return fail(res, 404, 'Commande introuvable.');
    if (!['cash', 'card'].includes(method)) return fail(res, 400, 'Choisissez le mode de règlement reçu au comptoir.');
    const result = db.prepare('INSERT OR IGNORE INTO payments VALUES (?, ?, ?)').run(order.id, method, new Date().toISOString());
    const updated = byId.get(order.id);
    if (!result.changes && updated.method !== method) return fail(res, 409, 'Cette commande est déjà réglée.');
    res.status(result.changes ? 201 : 200).json(formatOrder(updated));
  });
  app.patch('/api/orders/:id/status', staff, (req, res) => {
    const order = byId.get(req.params.id);
    const status = req.body?.status;
    if (!order) return fail(res, 404, 'Commande introuvable.');
    if (status === order.status) return res.json(formatOrder(order));
    if (!Number.isInteger(status) || status !== order.status + 1 || status >= stages.length) {
      return fail(res, 409, 'Actualisez la commande avant de changer son statut.');
    }
    const history = [...JSON.parse(order.history), { status, at: new Date().toISOString() }];
    const change = db.prepare('UPDATE orders SET status = ?, history = ? WHERE id = ? AND status = ?')
      .run(status, JSON.stringify(history), order.id, order.status);
    if (!change.changes) return fail(res, 409, 'La commande a changé. Actualisez la liste.');
    res.json(formatOrder(byId.get(order.id)));
  });
  app.use('/api', (_req, res) => fail(res, 404, 'Adresse introuvable.'));
  const site = resolve('dist');
  if (existsSync(resolve(site, 'index.html'))) app.use(express.static(site));
  app.use((error, _req, res, _next) => {
    if (error.status === 413) return fail(res, 413, 'Le formulaire est trop volumineux.');
    if (error.status === 400) return fail(res, 400, 'Données reçues invalides.');
    console.error(error);
    return fail(res, 500, 'Le serveur a rencontré un problème. Réessayez.');
  });
  return { app, close: () => db.close() };
}
