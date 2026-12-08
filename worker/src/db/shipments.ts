/**
 * Persistence for shipments and their tracking history (D1, parameterized SQL).
 * Replaces the TypeORM repositories of back/src/shipments. No business rules here.
 */
import { toDb } from '../lib/time';
import { limaDayEnd, limaDayStart } from '../lib/lima-time';

export interface ShipmentRow {
  id: string;
  tracking_code: string;
  sender_id: string | null;
  sender_name: string;
  sender_dni: string | null;
  sender_phone: string;
  sender_email: string | null;
  origin_address: string;
  recipient_name: string;
  recipient_phone: string;
  destination_city: string;
  destination_address: string | null;
  package_size: string;
  package_weight: number;
  package_description: string | null;
  shipment_kind: string; // 'paquete' | 'encomienda'
  price: number;
  status: string;
  current_location: string | null;
  eta_date: string | null;
  payment_status: string;
  payment_method: string | null;
  payment_reference: string | null;
  payment_date: string | null;
  created_at: string;
  updated_at: string;
  delivered_at: string | null;
}

export interface HistoryRow {
  id: string;
  shipment_id: string;
  shipment_type: string;
  status: string;
  location: string | null;
  notes: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface NewHistory {
  shipmentId: string;
  status: string;
  location?: string | null;
  notes?: string | null;
  changedBy?: string | null;
}

export interface ShipmentFilters {
  status?: string;
  payment_status?: string;
  destination?: string;
  from?: string; // YYYY-MM-DD, Lima calendar day
  to?: string;
  search?: string;
  sort?: string;
  order?: 'ASC' | 'DESC';
}

const SORT_COLUMNS: Record<string, string> = {
  created_at: 'created_at',
  price: 'price',
  status: 'status',
  destination: 'destination_city',
  tracking_code: 'tracking_code',
};

export function insertHistory(db: D1Database, h: NewHistory, at = new Date()): D1PreparedStatement {
  return db
    .prepare(
      `INSERT INTO tracking_history (id, shipment_id, shipment_type, status, location, notes, changed_by, created_at)
       VALUES (?, ?, 'package', ?, ?, ?, ?, ?)`,
    )
    .bind(crypto.randomUUID(), h.shipmentId, h.status, h.location ?? null, h.notes ?? null, h.changedBy ?? null, toDb(at));
}

export async function findById(db: D1Database, id: string): Promise<ShipmentRow | null> {
  return db.prepare('SELECT * FROM shipments WHERE id = ?').bind(id).first<ShipmentRow>();
}

export async function findByTrackingCode(db: D1Database, code: string): Promise<ShipmentRow | null> {
  return db.prepare('SELECT * FROM shipments WHERE tracking_code = ?').bind(code).first<ShipmentRow>();
}

/** Highest tracking code with the given prefix, e.g. "ZE-20261202-". */
export async function lastTrackingCode(db: D1Database, prefix: string): Promise<string | null> {
  return db
    .prepare('SELECT tracking_code FROM shipments WHERE tracking_code LIKE ? ORDER BY tracking_code DESC LIMIT 1')
    .bind(`${prefix}%`)
    .first<string>('tracking_code');
}

export interface NewShipment {
  trackingCode: string;
  senderName: string;
  senderDni: string;
  senderPhone: string;
  senderEmail: string;
  originAddress: string;
  recipientName: string;
  recipientPhone: string;
  destinationCity: string;
  packageSize: string;
  packageWeight: number;
  packageDescription: string | null;
  shipmentKind: string;
  price: number;
}

/** Inserts the shipment and its first history entry atomically. Returns the new id. */
export async function insertShipment(
  db: D1Database,
  s: NewShipment,
  history: Omit<NewHistory, 'shipmentId'>,
): Promise<string> {
  const id = crypto.randomUUID();
  const now = new Date();
  const ts = toDb(now);
  await db.batch([
    db
      .prepare(
        `INSERT INTO shipments (
           id, tracking_code, sender_name, sender_dni, sender_phone, sender_email, origin_address,
           recipient_name, recipient_phone, destination_city, package_size, package_weight,
           package_description, shipment_kind, price, status, payment_status, payment_method, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'registered', 'cod', 'cash_on_delivery', ?, ?)`,
      )
      .bind(
        id, s.trackingCode, s.senderName, s.senderDni, s.senderPhone, s.senderEmail, s.originAddress,
        s.recipientName, s.recipientPhone, s.destinationCity, s.packageSize, s.packageWeight,
        s.packageDescription, s.shipmentKind, s.price, ts, ts,
      ),
    insertHistory(db, { ...history, shipmentId: id }, now),
  ]);
  return id;
}

/** Fields an admin action can change. */
export type ShipmentPatch = Pick<
  ShipmentRow,
  'status' | 'current_location' | 'eta_date' | 'payment_status' | 'payment_date' | 'delivered_at'
>;

/** Saves the shipment changes and its history entry atomically. Returns the new updated_at. */
export async function updateWithHistory(
  db: D1Database,
  id: string,
  patch: ShipmentPatch,
  history: Omit<NewHistory, 'shipmentId'>,
): Promise<string> {
  const now = new Date();
  const ts = toDb(now);
  await db.batch([
    db
      .prepare(
        `UPDATE shipments SET status = ?, current_location = ?, eta_date = ?, payment_status = ?,
           payment_date = ?, delivered_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(patch.status, patch.current_location, patch.eta_date, patch.payment_status,
        patch.payment_date, patch.delivered_at, ts, id),
    insertHistory(db, { ...history, shipmentId: id }, now),
  ]);
  return ts;
}

export async function addHistory(db: D1Database, h: NewHistory): Promise<void> {
  await insertHistory(db, h).run();
}

export async function getHistory(db: D1Database, shipmentId: string): Promise<HistoryRow[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM tracking_history WHERE shipment_id = ? AND shipment_type = 'package'
       ORDER BY created_at ASC`,
    )
    .bind(shipmentId)
    .all<HistoryRow>();
  return results;
}

function buildWhere(f: ShipmentFilters): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.status) { where.push('status = ?'); params.push(f.status); }
  if (f.payment_status) { where.push('payment_status = ?'); params.push(f.payment_status); }
  if (f.destination) { where.push('destination_city = ?'); params.push(f.destination); }
  if (f.from) { where.push('created_at >= ?'); params.push(toDb(limaDayStart(f.from))); }
  if (f.to) { where.push('created_at <= ?'); params.push(toDb(limaDayEnd(f.to))); }
  if (f.search) {
    const term = f.search.trim();
    const like = `%${term.toLowerCase().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push(`(LOWER(tracking_code) LIKE ? ESCAPE '\\'
      OR LOWER(sender_name) LIKE ? ESCAPE '\\'
      OR LOWER(recipient_name) LIKE ? ESCAPE '\\'
      OR sender_dni = ? OR sender_phone = ? OR recipient_phone = ?)`);
    params.push(like, like, like, term, term, term);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

function buildOrder(f: ShipmentFilters): string {
  const col = SORT_COLUMNS[f.sort ?? 'created_at'] ?? 'created_at';
  const dir = f.order === 'ASC' ? 'ASC' : 'DESC';
  // Stable secondary order so pagination does not shuffle equal rows.
  return col === 'created_at' ? `ORDER BY created_at ${dir}` : `ORDER BY ${col} ${dir}, created_at DESC`;
}

export async function list(
  db: D1Database,
  f: ShipmentFilters,
  page: number,
  limit: number,
): Promise<{ items: ShipmentRow[]; total: number }> {
  const { sql, params } = buildWhere(f);
  const [rows, count] = await db.batch([
    db.prepare(`SELECT * FROM shipments ${sql} ${buildOrder(f)} LIMIT ? OFFSET ?`).bind(...params, limit, (page - 1) * limit),
    db.prepare(`SELECT COUNT(*) AS total FROM shipments ${sql}`).bind(...params),
  ]);
  return {
    items: rows.results as ShipmentRow[],
    total: Number((count.results[0] as { total: number } | undefined)?.total ?? 0),
  };
}

export async function listForExport(db: D1Database, f: ShipmentFilters, max: number): Promise<ShipmentRow[]> {
  const { sql, params } = buildWhere(f);
  const { results } = await db
    .prepare(`SELECT * FROM shipments ${sql} ${buildOrder(f)} LIMIT ?`)
    .bind(...params, max)
    .all<ShipmentRow>();
  return results;
}
