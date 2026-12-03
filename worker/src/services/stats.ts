/** Read-only reporting for the admin dashboard. Port of shipments-stats.service.ts. All "days" follow Lima time. */
import { addDaysKey, limaDateKey, limaDayStart } from '../lib/lima-time';
import { fromDb, toDb } from '../lib/time';
import type { ShipmentRow } from '../db/shipments';

const DAYS = 14;

type WindowRow = Pick<ShipmentRow, 'id' | 'created_at' | 'delivered_at' | 'price' | 'status'>;

export async function getDashboard(db: D1Database) {
  const now = new Date();
  const todayKey = limaDateKey(now);
  const todayStart = limaDayStart(todayKey);
  const seriesFrom = addDaysKey(todayKey, -(DAYS - 1));

  // One round trip for all reads.
  const [byStatusRes, collectedRes, toCollectRes, windowRes, topDestRes, deliveredRes, delayedRes, recentRes] =
    await db.batch([
      db.prepare('SELECT status, COUNT(*) AS count FROM shipments GROUP BY status'),
      db.prepare(`SELECT COALESCE(SUM(price), 0) AS total FROM shipments WHERE payment_status = 'paid'`),
      db.prepare(
        `SELECT COALESCE(SUM(price), 0) AS total FROM shipments
         WHERE payment_status IN ('cod', 'pending') AND status != 'cancelled'`,
      ),
      db
        .prepare('SELECT id, created_at, delivered_at, price, status FROM shipments WHERE created_at >= ?')
        .bind(toDb(limaDayStart(seriesFrom))),
      db.prepare(
        `SELECT destination_city AS destination, COUNT(*) AS count, COALESCE(SUM(price), 0) AS revenue
         FROM shipments WHERE status != 'cancelled'
         GROUP BY destination_city ORDER BY COUNT(*) DESC LIMIT 6`,
      ),
      db
        .prepare(`SELECT id, created_at, delivered_at FROM shipments WHERE status = 'delivered' AND delivered_at >= ?`)
        .bind(toDb(limaDayStart(addDaysKey(todayKey, -90)))),
      db.prepare(
        `SELECT * FROM shipments WHERE status IN ('in_transit', 'arrived') ORDER BY eta_date ASC LIMIT 200`,
      ),
      db.prepare('SELECT * FROM shipments ORDER BY created_at DESC LIMIT 8'),
    ]);

  const byStatus = byStatusRes.results as Array<{ status: string; count: number }>;
  const recentWindow = windowRes.results as WindowRow[];
  const topDest = topDestRes.results as Array<{ destination: string; count: number; revenue: number }>;
  const deliveredWindow = deliveredRes.results as Array<Pick<ShipmentRow, 'id' | 'created_at' | 'delivered_at'>>;
  const delayed = delayedRes.results as ShipmentRow[];
  const recent = recentRes.results as ShipmentRow[];

  const statusCounts: Record<string, number> = {};
  for (const r of byStatus) statusCounts[r.status] = Number(r.count);

  // Per-day series, bucketed in Lima time.
  const series = new Map<string, { date: string; created: number; delivered: number; revenue: number }>();
  for (let i = 0; i < DAYS; i++) {
    const date = addDaysKey(seriesFrom, i);
    series.set(date, { date, created: 0, delivered: 0, revenue: 0 });
  }
  for (const s of recentWindow) {
    const bucket = series.get(limaDateKey(fromDb(s.created_at)));
    if (bucket && s.status !== 'cancelled') {
      bucket.created += 1;
      bucket.revenue += Number(s.price);
    }
    if (s.delivered_at) {
      const d = series.get(limaDateKey(fromDb(s.delivered_at)));
      if (d) d.delivered += 1;
    }
  }

  const registeredToday = recentWindow.filter((s) => fromDb(s.created_at) >= todayStart).length;
  const deliveredToday = recentWindow.filter((s) => s.delivered_at && fromDb(s.delivered_at) >= todayStart).length;

  const hours = deliveredWindow
    .filter((s) => s.delivered_at)
    .map((s) => (fromDb(s.delivered_at!).getTime() - fromDb(s.created_at).getTime()) / 36e5);
  const avgDeliveryHours = hours.length
    ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10
    : null;

  const late = delayed
    .filter((s) => s.eta_date && String(s.eta_date).slice(0, 10) < todayKey)
    .slice(0, 8)
    .map((s) => ({
      id: s.id,
      tracking_code: s.tracking_code,
      destination_city: s.destination_city,
      status: s.status,
      eta_date: String(s.eta_date).slice(0, 10),
    }));

  const totalShipments = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const total = (res: { results: unknown[] }) => Number((res.results[0] as { total?: number } | undefined)?.total ?? 0);

  return {
    registered_today: registeredToday,
    in_transit: statusCounts['in_transit'] ?? 0,
    delivered_today: deliveredToday,
    totals: { shipments: totalShipments, by_status: statusCounts },
    revenue: { collected: total(collectedRes), to_collect: total(toCollectRes) },
    avg_delivery_hours: avgDeliveryHours,
    series: [...series.values()],
    top_destinations: topDest.map((r) => ({
      destination: r.destination,
      shipments: Number(r.count),
      revenue: Number(r.revenue),
    })),
    late,
    recent: recent.map((s) => ({
      id: s.id,
      tracking_code: s.tracking_code,
      status: s.status,
      destination_city: s.destination_city,
      price: Number(s.price),
      created_at: fromDb(s.created_at).toISOString(),
    })),
  };
}
