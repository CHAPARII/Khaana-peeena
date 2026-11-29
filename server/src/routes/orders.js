import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import db from '../database/db.js';
import { authenticate, allow } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

const router = Router();
const statuses = ['Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'];
const kitchen = allow('admin', 'manager', 'staff');
const orderPattern = /^KP-\d{8}-[A-F0-9]{6}$/;
const requestPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

const createOrder = db.transaction(({ customerName, phone, fulfilmentType, tableNumber, notes, items, requestId }) => {
  const fingerprint = requestId && createHash('sha256').update(JSON.stringify({ customerName, phone, fulfilmentType, tableNumber, notes, items })).digest('hex');
  if (requestId) {
    const previous = db.prepare('SELECT order_id, fingerprint FROM order_requests WHERE id = ?').get(requestId);
    if (previous) {
      if (previous.fingerprint !== fingerprint) return { status: 409, message: 'This checkout request has already been used.' };
      return { status: 200, order: db.prepare('SELECT * FROM orders WHERE id = ?').get(previous.order_id) };
    }
  }

  const ids = items.map(item => item.menuItemId);
  const placeholders = ids.map(() => '?').join(', ');
  const catalog = db.prepare('SELECT id, name, price FROM menu_items WHERE available = 1 AND id IN (' + placeholders + ')').all(...ids);
  if (catalog.length !== ids.length) return { status: 400, message: 'One or more items are unavailable. Review your cart.' };
  const byId = new Map(catalog.map(item => [item.id, item]));
  const lines = items.map(item => ({ ...byId.get(item.menuItemId), quantity: item.quantity }));
  const subtotal = Number(lines.reduce((sum, line) => sum + line.price * line.quantity, 0).toFixed(2));
  const tax = Number((subtotal * .05).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  let number;
  do {
    number = 'KP-' + date + '-' + randomBytes(3).toString('hex').toUpperCase();
  } while (db.prepare('SELECT 1 FROM orders WHERE order_number = ?').get(number));

  const { lastInsertRowid } = db.prepare(
    'INSERT INTO orders (order_number, customer_name, phone, fulfilment_type, table_number, notes, subtotal, tax, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(number, customerName, phone, fulfilmentType, tableNumber, notes, subtotal, tax, total);
  const insert = db.prepare(
    'INSERT INTO order_items (order_id, menu_item_id, item_name, quantity, unit_price) VALUES (?, ?, ?, ?, ?)'
  );
  for (const line of lines) insert.run(lastInsertRowid, line.id, line.name, line.quantity, line.price);
  if (requestId) db.prepare('INSERT INTO order_requests (id, order_id, fingerprint) VALUES (?, ?, ?)').run(requestId, lastInsertRowid, fingerprint);
  return { status: 201, order: db.prepare('SELECT * FROM orders WHERE id = ?').get(lastInsertRowid) };
});

router.post('/', (req, res) => {
  const { customerName, phone, fulfilmentType, tableNumber, notes, items, requestId } = req.body || {};
  const name = typeof customerName === 'string' ? customerName.trim() : '';
  const telephone = String(phone ?? '').trim();
  const table = typeof tableNumber === 'string' ? tableNumber.trim() : '';
  if (name.length < 2 || name.length > 100 || !/^[-+() 0-9]{7,20}$/.test(telephone) ||
    telephone.replace(/\D/g, '').length < 7 || !['pickup', 'dine-in'].includes(fulfilmentType) ||
    (fulfilmentType === 'dine-in' && (!table || table.length > 10)) ||
    (requestId != null && (typeof requestId !== 'string' || !requestPattern.test(requestId))) ||
    !Array.isArray(items) || items.length < 1 || items.length > 20) {
    return res.status(400).json({ message: 'Please check your order details.' });
  }

  const lines = items.map(item => ({
    menuItemId: Number(item?.menuItemId),
    quantity: Number(item?.quantity)
  }));
  if (lines.some(line => !Number.isSafeInteger(line.menuItemId) || line.menuItemId < 1 ||
    !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 20) ||
    new Set(lines.map(line => line.menuItemId)).size !== lines.length) {
    return res.status(400).json({ message: 'Please check the items and quantities in your cart.' });
  }

  const { status, order, message } = createOrder.immediate({
    customerName: name, phone: telephone, fulfilmentType,
    tableNumber: fulfilmentType === 'dine-in' ? table : null,
    notes: typeof notes === 'string' ? notes.trim().slice(0, 400) : '',
    items: lines,
    requestId
  });
  res.status(status).json(order ? { order } : { message });
});

router.get('/track/:number', (req, res) => {
  if (!orderPattern.test(req.params.number)) return res.status(404).json({ message: 'Order not found.' });
  const order = db.prepare('SELECT order_number, status, total, created_at FROM orders WHERE order_number = ?').get(req.params.number);
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  res.json({ order });
});

router.get('/', authenticate, kitchen, (req, res) => {
  const status = req.query.status;
  const orders = statuses.includes(status)
    ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC').all(status)
    : db.prepare('SELECT * FROM orders ORDER BY id DESC').all();
  res.json(orders);
});

router.get('/:id/items', authenticate, kitchen, (req, res) => {
  const rows = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(req.params.id);
  res.json(rows);
});

router.patch('/:id/status', authenticate, kitchen, (req, res) => {
  const status = req.body?.status;
  if (!statuses.includes(status)) return res.status(400).json({ message: 'Invalid order status.' });
  const order = db.transaction(() => {
    const updated = db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING *')
      .get(status, req.params.id);
    if (updated) audit(req.user, 'update_status', 'order', req.params.id, status);
    return updated;
  })();
  if (!order) return res.status(404).json({ message: 'Order not found.' });
  res.json(order);
});

export default router;
