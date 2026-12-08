/** Pricing rules. Port of back/src/pricing/pricing.service.ts. */
import * as repo from '../db/pricing';
import { DESTINATION_BY_NAME, WEIGHT_LIMITS } from '../domain/constants';
import { badRequest, notFound } from '../lib/errors';
import { fromDb } from '../lib/time';
import type { CalculatePriceInput, UpdateRateInput } from '../schemas';

export async function getRatesByDestination(db: D1Database, destination?: string) {
  const rows = await repo.listActive(db, destination);
  const byDest = new Map<string, Array<{ size: string; price: number; weightLimit: number | null }>>();
  for (const r of rows) {
    if (!byDest.has(r.destination)) byDest.set(r.destination, []);
    byDest.get(r.destination)!.push({
      size: r.package_size,
      price: Number(r.price),
      weightLimit: WEIGHT_LIMITS[r.package_size] ?? null,
    });
  }
  return [...byDest.entries()].map(([destination, rates]) => {
    const place = DESTINATION_BY_NAME.get(destination);
    return {
      destination,
      department: place?.department ?? null,
      province: place?.province ?? null,
      district: place?.district ?? null,
      rates,
    };
  });
}

export const getDestinations = (db: D1Database) => repo.destinations(db);

export async function calculatePrice(db: D1Database, dto: CalculatePriceInput) {
  const limit = WEIGHT_LIMITS[dto.size];
  // Same expression as the original: an unknown size gives limit === undefined -> invalid.
  const weightValid = limit === null || dto.weight_kg <= (limit as number);
  const rate = await repo.findActive(db, dto.destination, dto.size);
  if (!rate) throw badRequest('Destino o tamaño de paquete no válido', 'INVALID_DESTINATION_OR_SIZE');
  return { price: Number(rate.price), weight_valid: weightValid, weight_limit_kg: limit };
}

export async function getPrice(db: D1Database, destination: string, size: string): Promise<number | null> {
  const rate = await repo.findActive(db, destination, size);
  return rate ? Number(rate.price) : null;
}

export async function listAll(db: D1Database) {
  const rates = await repo.listAll(db);
  return rates.map((r) => ({
    id: r.id,
    destination: r.destination,
    size: r.package_size,
    price: Number(r.price),
    active: !!r.active,
    updated_at: fromDb(r.updated_at).toISOString(),
  }));
}

export async function updateRate(db: D1Database, id: string, patch: UpdateRateInput) {
  const rate = await repo.findById(db, id);
  if (!rate) throw notFound('Tarifa no encontrada.', 'RATE_NOT_FOUND');
  const price = patch.price !== undefined ? patch.price : Number(rate.price);
  const active = patch.active !== undefined ? patch.active : !!rate.active;
  await repo.update(db, id, price, active);
  return { id, price, active };
}
