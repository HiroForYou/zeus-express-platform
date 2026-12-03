import { addDaysKey, limaDateKey, limaDayStart } from './lima-time';

describe('lima time helpers', () => {
  it('uses the Lima calendar day, not UTC', () => {
    // 02:00 UTC on the 2nd is still the 1st at 21:00 in Lima.
    expect(limaDateKey(new Date('2026-03-02T02:00:00Z'))).toBe('2026-03-01');
    expect(limaDateKey(new Date('2026-03-02T06:00:00Z'))).toBe('2026-03-02');
  });

  it('day starts at 05:00 UTC', () => {
    expect(limaDayStart('2026-03-02').toISOString()).toBe('2026-03-02T05:00:00.000Z');
  });

  it('keeps a shipment registered at 22:23 Lima on the same Lima day', () => {
    // 22:23 in Lima is 03:23 UTC of the next day.
    expect(limaDateKey(new Date('2026-12-03T03:23:00Z'))).toBe('2026-12-02');
  });

  it('adds days across month boundaries', () => {
    expect(addDaysKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
  });
});
