/** /api/admin (JWT required). Port of back/src/admin/admin.controller.ts. */
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import type { ShipmentRow } from '../db/shipments';
import { emailsByIds } from '../db/users';
import { INTERNAL_PREFIX, WEIGHT_LIMITS } from '../domain/constants';
import { toCsv } from '../lib/csv';
import { limaDateKey } from '../lib/lima-time';
import { dateOnly, fromDb, isoOrNull } from '../lib/time';
import { body, query, requireAdmin, throttle, uuidParam } from '../middleware';
import {
  addNoteSchema, bulkStatusSchema, cancelShipmentSchema, listShipmentsSchema, updatePaymentSchema,
  updateRateSchema, updateStatusSchema,
  type AddNoteInput, type BulkStatusInput, type CancelShipmentInput, type ListShipmentsInput,
  type UpdatePaymentInput, type UpdateRateInput, type UpdateStatusInput,
} from '../schemas';
import * as pricing from '../services/pricing';
import * as shipments from '../services/shipments';
import { getDashboard } from '../services/stats';

const listItem = (s: ShipmentRow) => ({
  id: s.id,
  tracking_code: s.tracking_code,
  sender_name: s.sender_name,
  recipient_name: s.recipient_name,
  destination_city: s.destination_city,
  package_size: s.package_size,
  package_weight: Number(s.package_weight),
  price: Number(s.price),
  status: s.status,
  payment_status: s.payment_status,
  created_at: fromDb(s.created_at).toISOString(),
});

export const adminRoutes = new Hono<AppEnv>();

// Throttle runs before the guard, as the global ThrottlerGuard did in Nest.
const guarded = (route: string) => [throttle(route), requireAdmin] as const;

// ── Shipments ─────────────────────────────────────────────────────────────

adminRoutes.get('/shipments', ...guarded('admin.list'), async (c) => {
  const q = query<ListShipmentsInput>(c, listShipmentsSchema);
  const result = await shipments.findAll(c.env.DB, q);
  return c.json({
    success: true,
    meta: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      total_pages: Math.max(1, Math.ceil(result.total / result.limit)),
    },
    data: result.items.map(listItem),
  });
});

adminRoutes.get('/shipments/export', ...guarded('admin.export'), async (c) => {
  const q = query<ListShipmentsInput>(c, listShipmentsSchema);
  const rows = await shipments.findForExport(c.env.DB, q);
  const csv = toCsv(
    [
      'Código', 'Fecha (Lima)', 'Remitente', 'DNI remitente', 'Celular remitente',
      'Destinatario', 'Celular destinatario', 'Destino', 'Tipo', 'Tamaño', 'Peso (kg)',
      'Precio (S/)', 'Estado', 'Pago',
    ],
    rows.map((s) => [
      s.tracking_code, limaDateKey(fromDb(s.created_at)), s.sender_name, s.sender_dni, s.sender_phone,
      s.recipient_name, s.recipient_phone, s.destination_city, s.shipment_kind, s.package_size,
      Number(s.package_weight), Number(s.price).toFixed(2), s.status, s.payment_status,
    ]),
  );
  return c.body(csv, 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="envios-${limaDateKey(new Date())}.csv"`,
  });
});

adminRoutes.patch('/shipments/bulk-status', ...guarded('admin.bulk'), async (c) => {
  const dto = await body<BulkStatusInput>(c, bulkStatusSchema);
  const data = await shipments.bulkUpdateStatus(
    c.env.DB,
    dto.ids,
    { status: dto.status, location: dto.location, notes: dto.notes },
    c.get('admin').id,
  );
  return c.json({ success: true, data });
});

adminRoutes.get('/shipments/:id', ...guarded('admin.detail'), uuidParam, async (c) => {
  const s = await shipments.findOne(c.env.DB, c.req.param('id'));
  const history = await shipments.getTrackingHistory(c.env.DB, s.id);
  // Resolve who made each change in a single query.
  const actorIds = [...new Set(history.map((h) => h.changed_by).filter((x): x is string => !!x))];
  const emailById = await emailsByIds(c.env.DB, actorIds);
  return c.json({
    success: true,
    data: {
      ...listItem(s),
      sender_dni: s.sender_dni,
      sender_phone: s.sender_phone,
      sender_email: s.sender_email,
      origin_address: s.origin_address,
      recipient_phone: s.recipient_phone,
      destination_address: s.destination_address,
      package_description: s.package_description,
      shipment_kind: s.shipment_kind,
      weight_limit: WEIGHT_LIMITS[s.package_size] ?? null,
      current_location: s.current_location,
      eta_date: dateOnly(s.eta_date),
      payment_method: s.payment_method,
      payment_date: isoOrNull(s.payment_date),
      delivered_at: isoOrNull(s.delivered_at),
      updated_at: fromDb(s.updated_at).toISOString(),
      history: history.map((h) => {
        const internal = !!h.notes?.startsWith(INTERNAL_PREFIX);
        return {
          status: h.status,
          location: h.location,
          internal,
          notes: internal ? h.notes!.slice(INTERNAL_PREFIX.length) : h.notes,
          actor: h.changed_by ? (emailById.get(h.changed_by) ?? null) : null,
          created_at: fromDb(h.created_at).toISOString(),
        };
      }),
    },
  });
});

adminRoutes.patch('/shipments/:id/status', ...guarded('admin.status'), uuidParam, async (c) => {
  const dto = await body<UpdateStatusInput>(c, updateStatusSchema);
  const s = await shipments.updateStatus(c.env.DB, c.req.param('id'), dto, c.get('admin').id);
  return c.json({
    success: true,
    data: { tracking_code: s.tracking_code, status: s.status, updated_at: fromDb(s.updated_at).toISOString() },
  });
});

adminRoutes.patch('/shipments/:id/payment', ...guarded('admin.payment'), uuidParam, async (c) => {
  const dto = await body<UpdatePaymentInput>(c, updatePaymentSchema);
  const s = await shipments.updatePaymentStatus(c.env.DB, c.req.param('id'), dto.payment_status, dto.notes, c.get('admin').id);
  return c.json({
    success: true,
    message: 'Estado de pago actualizado correctamente.',
    data: { tracking_code: s.tracking_code, payment_status: s.payment_status, payment_date: isoOrNull(s.payment_date) },
  });
});

adminRoutes.patch('/shipments/:id/cancel', ...guarded('admin.cancel'), uuidParam, async (c) => {
  const dto = await body<CancelShipmentInput>(c, cancelShipmentSchema);
  const s = await shipments.cancelShipment(c.env.DB, c.req.param('id'), dto.reason, c.get('admin').id);
  return c.json({
    success: true,
    message: 'Envío cancelado correctamente.',
    data: { tracking_code: s.tracking_code, status: s.status },
  });
});

adminRoutes.post('/shipments/:id/notes', ...guarded('admin.note'), uuidParam, async (c) => {
  const dto = await body<AddNoteInput>(c, addNoteSchema);
  await shipments.addInternalNote(c.env.DB, c.req.param('id'), dto.note, c.get('admin').id);
  return c.json({ success: true, message: 'Nota agregada.' }, 201);
});

// ── Dashboard ─────────────────────────────────────────────────────────────

adminRoutes.get('/dashboard', ...guarded('admin.dashboard'), async (c) =>
  c.json({ success: true, data: await getDashboard(c.env.DB) }),
);

// ── Pricing ───────────────────────────────────────────────────────────────

adminRoutes.get('/pricing', ...guarded('admin.pricing'), async (c) =>
  c.json({ success: true, data: await pricing.listAll(c.env.DB) }),
);

adminRoutes.patch('/pricing/:id', ...guarded('admin.pricing.update'), uuidParam, async (c) => {
  const dto = await body<UpdateRateInput>(c, updateRateSchema);
  return c.json({ success: true, data: await pricing.updateRate(c.env.DB, c.req.param('id'), dto) });
});
