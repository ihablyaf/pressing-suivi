const slots = ['morning', 'afternoon'];

export function installOperations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS catalog_options (
      id TEXT PRIMARY KEY, cents INTEGER NOT NULL, active INTEGER NOT NULL CHECK(active IN (0, 1))
    );
    CREATE TABLE IF NOT EXISTS shop_capacity (
      slot TEXT PRIMARY KEY, capacity INTEGER NOT NULL CHECK(capacity BETWEEN 0 AND 30)
    );
    INSERT OR IGNORE INTO shop_capacity VALUES ('morning', 6), ('afternoon', 6);
    CREATE INDEX IF NOT EXISTS appointments_schedule ON appointments(date, slot, status);
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY, client_id TEXT NOT NULL REFERENCES users(id),
      order_id TEXT REFERENCES orders(id), appointment_id TEXT REFERENCES appointments(id),
      kind TEXT NOT NULL, created TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS notifications_client ON notifications(client_id, id DESC);
    CREATE TRIGGER IF NOT EXISTS notify_new_order AFTER INSERT ON orders BEGIN
      INSERT INTO notifications (client_id, order_id, kind, created)
        VALUES (NEW.client_id, NEW.id, 'order_created', NEW.created);
    END;
    CREATE TRIGGER IF NOT EXISTS notify_order_status AFTER UPDATE OF status ON orders
    WHEN NEW.status <> OLD.status BEGIN
      INSERT INTO notifications (client_id, order_id, kind, created)
        VALUES (NEW.client_id, NEW.id, 'order_' || NEW.status, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
    END;
    CREATE TRIGGER IF NOT EXISTS notify_appointment AFTER UPDATE OF status ON appointments
    WHEN NEW.status <> OLD.status AND NEW.status IN ('confirmed', 'rejected') BEGIN
      INSERT INTO notifications (client_id, appointment_id, kind, created)
        VALUES (NEW.client_id, NEW.id, 'appointment_' || NEW.status, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
    END;
    CREATE TRIGGER IF NOT EXISTS notify_payment AFTER INSERT ON payments BEGIN
      INSERT INTO notifications (client_id, order_id, kind, created)
        SELECT client_id, id, 'payment', NEW.paid_at FROM orders WHERE id = NEW.order_id;
    END;
  `);

  const availability = db.prepare(`
    SELECT c.slot, c.capacity, COUNT(a.id) AS booked
    FROM shop_capacity c LEFT JOIN appointments a ON a.slot = c.slot AND a.date = ?
      AND a.status IN ('confirmed', 'completed')
    GROUP BY c.slot, c.capacity ORDER BY c.slot DESC
  `);
  const customerNotifications = db.prepare(`
    SELECT n.id, n.kind, n.order_id AS orderId, n.appointment_id AS appointmentId,
      a.date AS appointmentDate, o.number AS orderNumber, n.created, n.read
    FROM notifications n LEFT JOIN orders o ON n.order_id = o.id
    LEFT JOIN appointments a ON n.appointment_id = a.id
    WHERE n.client_id = ? ORDER BY n.id DESC LIMIT 100
  `);
  const confirm = db.prepare(`
    UPDATE appointments SET status = 'confirmed' WHERE id = ? AND status = 'pending'
    AND (SELECT COUNT(*) FROM appointments a WHERE a.date = appointments.date AND a.slot = appointments.slot
      AND a.status IN ('confirmed','completed')) < (SELECT capacity FROM shop_capacity WHERE slot = appointments.slot)
  `);

  function remaining(date) {
    return availability.all(date).map(row => ({ ...row, remaining: Math.max(0, row.capacity - row.booked) }));
  }

  function mount(app, { staff, fail, validDate, today, getCatalog, baseCatalog }) {
    const capacityRows = db.prepare('SELECT slot, capacity FROM shop_capacity');
    const clientOnly = (req, res, next) => req.user.role === 'client'
      ? next() : fail(res, 403, 'Cette action est réservée au client.');

    app.get('/api/operations/catalog', staff, (_req, res) => res.json(getCatalog()));
    app.patch('/api/operations/catalog/:id', staff, (req, res) => {
      const item = baseCatalog.find(entry => entry.id === req.params.id);
      const { cents, active } = req.body ?? {};
      if (!item) return fail(res, 404, 'Article introuvable.');
      if (!Number.isInteger(cents) || cents < 1 || cents > 50000 || typeof active !== 'boolean') {
        return fail(res, 400, 'Saisissez un prix de 0,01 à 500 € et choisissez la disponibilité.');
      }
      db.prepare(`INSERT INTO catalog_options VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET cents = excluded.cents, active = excluded.active`).run(item.id, cents, Number(active));
      res.json({ ...item, cents, active });
    });

    app.get('/api/operations/capacity', staff, (_req, res) => res.json(capacityRows.all()));
    app.patch('/api/operations/capacity', staff, (req, res) => {
      const { morning, afternoon } = req.body ?? {};
      if (![morning, afternoon].every(value => Number.isInteger(value) && value >= 0 && value <= 30)) {
        return fail(res, 400, 'Indiquez de 0 à 30 places par demi-journée.');
      }
      db.prepare("UPDATE shop_capacity SET capacity = CASE slot WHEN 'morning' THEN ? ELSE ? END").run(morning, afternoon);
      res.json(capacityRows.all());
    });
    app.get('/api/availability', (req, res) => {
      const { date } = req.query;
      if (!validDate(date) || date < today()) return fail(res, 400, 'Choisissez une date à venir.');
      res.json(remaining(date).map(({ slot, remaining }) => ({ slot, remaining })));
    });

    app.get('/api/notifications', clientOnly, (req, res) => {
      const entries = customerNotifications.all(req.user.id).map(({ orderNumber, read, ...row }) => ({
        ...row, read: Boolean(read), reference: orderNumber ? 'PS-' + String(orderNumber).padStart(4, '0') : null,
      }));
      const { unread } = db.prepare('SELECT COUNT(*) AS unread FROM notifications WHERE client_id = ? AND read = 0').get(req.user.id);
      res.json({ entries, unread });
    });
    app.post('/api/notifications/read', clientOnly, (req, res) => {
      const through = req.body?.through;
      if (!Number.isInteger(through) || through < 1) return fail(res, 400, 'Notification invalide.');
      db.prepare('UPDATE notifications SET read = 1 WHERE client_id = ? AND id <= ?').run(req.user.id, through);
      res.sendStatus(204);
    });

    app.get('/api/operations/report', staff, (req, res) => {
      const days = Number(req.query.days ?? 7);
      if (![7, 30, 90].includes(days)) return fail(res, 400, 'Choisissez 7, 30 ou 90 jours.');
      const end = new Date(today() + 'T00:00:00Z');
      const start = new Date(+end - (days - 1) * 86400000).toISOString().slice(0, 10);
      const last = new Date(+end + 86400000).toISOString().slice(0, 10);
      const revenue = db.prepare(`SELECT p.method, COUNT(*) AS count, SUM(o.cents) AS cents
        FROM payments p JOIN orders o ON o.id = p.order_id WHERE p.paid_at >= ? AND p.paid_at < ?
        GROUP BY p.method ORDER BY p.method`).all(start, last);
      const orders = db.prepare('SELECT COUNT(*) AS count FROM orders WHERE created >= ? AND created < ?').get(start, last).count;
      const volume = db.prepare(`SELECT line.value ->> '$.label' AS label, SUM(line.value ->> '$.quantity') AS quantity
        FROM order_lines l JOIN orders o ON o.id = l.order_id, json_each(l.lines) AS line
        WHERE o.created >= ? AND o.created < ? GROUP BY label ORDER BY quantity DESC, label LIMIT 5`).all(start, last);
      const { cents: outstanding } = db.prepare(`SELECT COALESCE(SUM(o.cents), 0) AS cents
        FROM orders o LEFT JOIN payments p ON p.order_id = o.id WHERE p.order_id IS NULL`).get();
      res.json({ start, end: end.toISOString().slice(0, 10), revenue, orders, volume, outstanding });
    });
  }

  return { remaining, confirm, mount };
}

export const validSlot = slot => slots.includes(slot);
