import { DEMO_EMAIL_DOMAIN, generateDemoShipments } from './demo-data';
import { canTransition } from '../shipments/shipment-status';
import { WEIGHT_LIMITS } from '../pricing/pricing.service';

const NOW = new Date('2026-03-15T15:00:00Z');

describe('demo data generator', () => {
  const data = generateDemoShipments(120, NOW);

  it('is deterministic', () => {
    expect(generateDemoShipments(120, NOW)).toEqual(data);
  });

  it('has unique tracking codes in the ZE-YYYYMMDD-### format', () => {
    const codes = data.map((d) => d.trackingCode);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^ZE-\d{8}-\d{3}$/);
  });

  it('only uses the reserved demo email domain and respects field rules', () => {
    for (const d of data) {
      expect(d.senderEmail.endsWith(`@${DEMO_EMAIL_DOMAIN}`)).toBe(true);
      expect(d.senderDni).toMatch(/^\d{8}$/);
      expect(d.senderPhone).toMatch(/^9\d{8}$/);
      expect(d.recipientPhone).toMatch(/^9\d{8}$/);
      const limit = WEIGHT_LIMITS[d.packageSize];
      if (limit != null) expect(d.packageWeight).toBeLessThanOrEqual(limit);
    }
  });

  it('builds a history that follows the real state machine', () => {
    for (const d of data) {
      for (let i = 1; i < d.history.length; i++) {
        expect(canTransition(d.history[i - 1].status, d.history[i].status)).toBe(true);
        expect(d.history[i].createdAt.getTime()).toBeGreaterThanOrEqual(d.history[i - 1].createdAt.getTime());
      }
      expect(d.history[d.history.length - 1].status).toBe(d.status);
      expect(d.history[d.history.length - 1].createdAt.getTime()).toBeLessThanOrEqual(NOW.getTime());
    }
  });

  it('covers every status so the admin screens have something to show', () => {
    const seen = new Set(data.map((d) => d.status));
    for (const s of ['registered', 'in_transit', 'arrived', 'delivered', 'cancelled']) {
      expect(seen.has(s)).toBe(true);
    }
  });
});
