import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { Shipment } from '../entities/shipment.entity';
import { addDaysKey, limaDateKey, limaDayStart } from '../common/lima-time';

const DAYS = 14;

/** Read-only reporting for the admin dashboard. All "days" follow Lima time. */
@Injectable()
export class ShipmentsStatsService {
  constructor(
    @InjectRepository(Shipment)
    private readonly repo: Repository<Shipment>,
  ) { }

  async getDashboard() {
    const now = new Date();
    const todayKey = limaDateKey(now);
    const todayStart = limaDayStart(todayKey);
    const seriesFrom = addDaysKey(todayKey, -(DAYS - 1));

    const [byStatusRaw, collectedRaw, toCollectRaw, recentWindow, topDestRaw, deliveredWindow, delayed, recent] =
      await Promise.all([
        this.repo
          .createQueryBuilder('s')
          .select('s.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .groupBy('s.status')
          .getRawMany<{ status: string; count: string }>(),
        this.repo
          .createQueryBuilder('s')
          .select('COALESCE(SUM(s.price), 0)', 'total')
          .where('s.paymentStatus = :p', { p: 'paid' })
          .getRawOne<{ total: string }>(),
        this.repo
          .createQueryBuilder('s')
          .select('COALESCE(SUM(s.price), 0)', 'total')
          .where('s.paymentStatus IN (:...p)', { p: ['cod', 'pending'] })
          .andWhere('s.status != :c', { c: 'cancelled' })
          .getRawOne<{ total: string }>(),
        this.repo.find({
          select: { id: true, createdAt: true, deliveredAt: true, price: true, status: true },
          where: { createdAt: MoreThanOrEqual(limaDayStart(seriesFrom)) },
        }),
        this.repo
          .createQueryBuilder('s')
          .select('s.destinationCity', 'destination')
          .addSelect('COUNT(*)', 'count')
          .addSelect('COALESCE(SUM(s.price), 0)', 'revenue')
          .where('s.status != :c', { c: 'cancelled' })
          .groupBy('s.destinationCity')
          .orderBy('COUNT(*)', 'DESC')
          .limit(6)
          .getRawMany<{ destination: string; count: string; revenue: string }>(),
        this.repo.find({
          select: { id: true, createdAt: true, deliveredAt: true },
          where: { status: 'delivered', deliveredAt: MoreThanOrEqual(limaDayStart(addDaysKey(todayKey, -90))) },
        }),
        this.repo.find({
          where: { status: In(['in_transit', 'arrived']) },
          order: { etaDate: 'ASC' },
          take: 200,
        }),
        this.repo.find({ order: { createdAt: 'DESC' }, take: 8 }),
      ]);

    const statusCounts: Record<string, number> = {};
    for (const r of byStatusRaw) statusCounts[r.status] = Number(r.count);

    // Per-day series, bucketed in Lima time.
    const series = new Map<string, { date: string; created: number; delivered: number; revenue: number }>();
    for (let i = 0; i < DAYS; i++) {
      const date = addDaysKey(seriesFrom, i);
      series.set(date, { date, created: 0, delivered: 0, revenue: 0 });
    }
    for (const s of recentWindow) {
      const bucket = series.get(limaDateKey(s.createdAt));
      if (bucket && s.status !== 'cancelled') {
        bucket.created += 1;
        bucket.revenue += Number(s.price);
      }
      if (s.deliveredAt) {
        const d = series.get(limaDateKey(s.deliveredAt));
        if (d) d.delivered += 1;
      }
    }

    const registeredToday = recentWindow.filter((s) => s.createdAt >= todayStart).length;
    const deliveredToday = recentWindow.filter((s) => s.deliveredAt && s.deliveredAt >= todayStart).length;

    const hours = deliveredWindow
      .filter((s) => s.deliveredAt)
      .map((s) => (s.deliveredAt!.getTime() - s.createdAt.getTime()) / 36e5);
    const avgDeliveryHours = hours.length
      ? Math.round((hours.reduce((a, b) => a + b, 0) / hours.length) * 10) / 10
      : null;

    const late = delayed
      .filter((s) => s.etaDate && String(s.etaDate).slice(0, 10) < todayKey)
      .slice(0, 8)
      .map((s) => ({
        id: s.id,
        tracking_code: s.trackingCode,
        destination_city: s.destinationCity,
        status: s.status,
        eta_date: String(s.etaDate).slice(0, 10),
      }));

    const totalShipments = Object.values(statusCounts).reduce((a, b) => a + b, 0);

    return {
      registered_today: registeredToday,
      in_transit: statusCounts['in_transit'] ?? 0,
      delivered_today: deliveredToday,
      totals: {
        shipments: totalShipments,
        by_status: statusCounts,
      },
      revenue: {
        collected: Number(collectedRaw?.total ?? 0),
        to_collect: Number(toCollectRaw?.total ?? 0),
      },
      avg_delivery_hours: avgDeliveryHours,
      series: [...series.values()],
      top_destinations: topDestRaw.map((r) => ({
        destination: r.destination,
        shipments: Number(r.count),
        revenue: Number(r.revenue),
      })),
      late,
      recent: recent.map((s) => ({
        id: s.id,
        tracking_code: s.trackingCode,
        status: s.status,
        destination_city: s.destinationCity,
        price: Number(s.price),
        created_at: s.createdAt.toISOString(),
      })),
    };
  }
}
