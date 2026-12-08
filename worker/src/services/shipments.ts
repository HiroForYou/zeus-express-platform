/** Shipment rules. Port of back/src/shipments/shipments.service.ts. */
import * as repo from '../db/shipments';
import type { ShipmentFilters, ShipmentRow } from '../db/shipments';
import { getPrice } from './pricing';
import { INTERNAL_PREFIX, WEIGHT_LIMITS } from '../domain/constants';
import { assertTransition, defaultLocation, maskName } from '../domain/shipment-status';
import { assertPaymentChange } from '../domain/payment-status';
import { HttpError, badRequest, notFound } from '../lib/errors';
import { limaDateKey } from '../lib/lima-time';
import { dateOnly, fromDb, toDb } from '../lib/time';
import type { CreateShipmentInput } from '../schemas';

export interface BulkResult {
  updated: string[];
  failed: Array<{ id: string; reason: string }>;
}

async function nextTrackingCode(db: D1Database): Promise<string> {
  // The code carries the Lima calendar day, not the UTC one (they differ after 19:00 in Lima).
  const prefix = `ZE-${limaDateKey(new Date()).replace(/-/g, '')}-`;
  const last = await repo.lastTrackingCode(db, prefix);
  const seq = last ? parseInt(last.slice(-3), 10) + 1 : 1;
  return `${prefix}${seq.toString().padStart(3, '0')}`;
}

const isUniqueViolation = (err: unknown) => /UNIQUE constraint failed/i.test((err as Error)?.message ?? '');

export async function create(db: D1Database, dto: CreateShipmentInput): Promise<{ tracking_code: string; price: number }> {
  const limit = WEIGHT_LIMITS[dto.package.size];
  if (limit != null && dto.package.weight > limit) {
    throw badRequest(
      `El peso ${dto.package.weight} kg excede el límite de ${limit} kg para tamaño ${dto.package.size}`,
      'INVALID_PACKAGE_WEIGHT',
      'package.weight',
    );
  }
  const price = await getPrice(db, dto.recipient.city, dto.package.size);
  if (price == null) throw badRequest('Destino o tamaño de paquete no válido', 'INVALID_DESTINATION_OR_SIZE');

  // Two concurrent requests can compute the same code; the UNIQUE index
  // rejects the loser, so retry with a fresh sequence number.
  for (let attempt = 1; ; attempt++) {
    const trackingCode = await nextTrackingCode(db);
    try {
      await repo.insertShipment(
        db,
        {
          trackingCode,
          senderName: dto.sender.name,
          senderDni: dto.sender.dni,
          senderPhone: dto.sender.phone,
          senderEmail: dto.sender.email,
          originAddress: dto.sender.address,
          recipientName: dto.recipient.name,
          recipientPhone: dto.recipient.phone,
          destinationCity: dto.recipient.city,
          packageSize: dto.package.size,
          packageWeight: dto.package.weight,
          packageDescription: dto.package.description ?? null,
          shipmentKind: dto.package.kind ?? 'paquete',
          price,
        },
        { status: 'registered', location: 'Lima - Almacén Central', notes: 'Envío registrado' },
      );
      return { tracking_code: trackingCode, price };
    } catch (err) {
      if (attempt >= 5 || !isUniqueViolation(err)) throw err;
    }
  }
}

export async function track(db: D1Database, trackingCode: string) {
  const shipment = await repo.findByTrackingCode(db, trackingCode.trim().toUpperCase());
  if (!shipment) {
    throw notFound(`No se encontró un envío con el código ${trackingCode}`, 'TRACKING_NOT_FOUND');
  }
  const history = await repo.getHistory(db, shipment.id);
  return {
    tracking_code: shipment.tracking_code,
    status: shipment.status,
    origin: 'Lima',
    destination: shipment.destination_city,
    recipient_name: maskName(shipment.recipient_name),
    current_location: shipment.current_location,
    eta_date: dateOnly(shipment.eta_date),
    created_at: fromDb(shipment.created_at).toISOString(),
    // Internal notes (e.g. payment remarks) are not public: only the status trail is.
    timeline: history
      .filter((h) => !h.notes?.startsWith('[interno]'))
      .map((h) => ({
        status: h.status,
        timestamp: fromDb(h.created_at).toISOString(),
        location: h.location,
        notes: h.notes,
      })),
  };
}

export async function findAll(db: D1Database, filters: ShipmentFilters & { page?: number; limit?: number }) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const { items, total } = await repo.list(db, filters, page, limit);
  return { items, total, page, limit };
}

/** Same filters, no pagination, capped so a click cannot load the whole table. */
export const findForExport = (db: D1Database, filters: ShipmentFilters, max = 5000) =>
  repo.listForExport(db, filters, max);

export async function findOne(db: D1Database, id: string): Promise<ShipmentRow> {
  const s = await repo.findById(db, id);
  if (!s) throw notFound('Envío no encontrado.', 'SHIPMENT_NOT_FOUND');
  return s;
}

export const getTrackingHistory = repo.getHistory;

const patchOf = (s: ShipmentRow): repo.ShipmentPatch => ({
  status: s.status,
  current_location: s.current_location,
  eta_date: s.eta_date,
  payment_status: s.payment_status,
  payment_date: s.payment_date,
  delivered_at: s.delivered_at,
});

export async function updateStatus(
  db: D1Database,
  id: string,
  data: { status: string; location?: string; eta_date?: string; notes?: string },
  actorId?: string,
): Promise<ShipmentRow> {
  const shipment = await findOne(db, id);
  assertTransition(shipment.status, data.status);
  shipment.status = data.status;
  const location = data.location || defaultLocation(data.status, shipment.destination_city);
  if (location) shipment.current_location = location;
  if (data.eta_date) shipment.eta_date = data.eta_date;
  if (data.status === 'delivered') shipment.delivered_at = toDb(new Date());
  shipment.updated_at = await repo.updateWithHistory(
    db,
    id,
    patchOf(shipment),
    { status: data.status, location, notes: data.notes ?? null, changedBy: actorId ?? null },
  );
  return shipment;
}

/** Applies one status to many shipments; each one is validated on its own. */
export async function bulkUpdateStatus(
  db: D1Database,
  ids: string[],
  data: { status: string; location?: string; notes?: string },
  actorId?: string,
): Promise<BulkResult> {
  const result: BulkResult = { updated: [], failed: [] };
  for (const id of [...new Set(ids)]) {
    try {
      await updateStatus(db, id, data, actorId);
      result.updated.push(id);
    } catch (err) {
      result.failed.push({ id, reason: err instanceof HttpError ? err.message : 'No se pudo actualizar.' });
    }
  }
  return result;
}

export async function updatePaymentStatus(
  db: D1Database,
  id: string,
  paymentStatus: string,
  notes?: string,
  actorId?: string,
): Promise<ShipmentRow> {
  const shipment = await findOne(db, id);
  const previous = shipment.payment_status;
  assertPaymentChange(shipment.status, previous, paymentStatus);
  shipment.payment_status = paymentStatus;
  if (paymentStatus === 'paid') shipment.payment_date = toDb(new Date());
  shipment.updated_at = await repo.updateWithHistory(db, id, patchOf(shipment), {
    status: shipment.status,
    notes: `${INTERNAL_PREFIX}Pago: ${previous} → ${paymentStatus}.${notes ? ` ${notes}` : ''}`,
    changedBy: actorId ?? null,
  });
  return shipment;
}

export async function cancelShipment(db: D1Database, id: string, reason: string, actorId?: string): Promise<ShipmentRow> {
  const shipment = await findOne(db, id);
  if (shipment.status !== 'registered') {
    throw badRequest('Solo se pueden cancelar envíos que están en estado registrado.', 'CANNOT_CANCEL');
  }
  shipment.status = 'cancelled';
  shipment.updated_at = await repo.updateWithHistory(db, id, patchOf(shipment), {
    status: 'cancelled',
    notes: `Envío cancelado: ${reason}`,
    changedBy: actorId ?? null,
  });
  return shipment;
}

/** Internal note: visible to staff only, status unchanged. */
export async function addInternalNote(db: D1Database, id: string, note: string, actorId?: string): Promise<void> {
  const shipment = await findOne(db, id);
  await repo.addHistory(db, {
    shipmentId: shipment.id,
    status: shipment.status,
    notes: `${INTERNAL_PREFIX}${note}`,
    changedBy: actorId ?? null,
  });
}
