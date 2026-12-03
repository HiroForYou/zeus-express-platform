// Pure rules. The first four blocks are the original back/src/**/*.spec.ts, ported as-is.
import { describe, expect, it } from 'vitest';
import { assertTransition, canTransition, maskName, defaultLocation } from '../src/domain/shipment-status';
import { assertPaymentChange, canChangePayment } from '../src/domain/payment-status';
import { csvCell, toCsv } from '../src/lib/csv';
import { addDaysKey, limaDateKey, limaDayStart } from '../src/lib/lima-time';
import { hashPassword, sha256Hex, verifyPassword } from '../src/lib/crypto';
import { fromDb, toDb } from '../src/lib/time';
import { validate } from '../src/lib/validation';
import { createShipmentSchema, listShipmentsSchema, updateRateSchema } from '../src/schemas';
import { HttpError } from '../src/lib/errors';

describe('shipment status transitions', () => {
  it('allows the normal forward flow', () => {
    expect(canTransition('registered', 'in_transit')).toBe(true);
    expect(canTransition('in_transit', 'arrived')).toBe(true);
    expect(canTransition('arrived', 'delivered')).toBe(true);
  });
  it('allows cancelling only a registered shipment', () => {
    expect(canTransition('registered', 'cancelled')).toBe(true);
    expect(canTransition('in_transit', 'cancelled')).toBe(false);
  });
  it('rejects moving backwards or out of a final state', () => {
    expect(canTransition('delivered', 'in_transit')).toBe(false);
    expect(canTransition('cancelled', 'registered')).toBe(false);
    expect(canTransition('arrived', 'in_transit')).toBe(false);
  });
  it('throws a coded error for an invalid transition', () => {
    expect(() => assertTransition('delivered', 'arrived')).toThrow();
  });
  it('treats unknown states as invalid', () => {
    expect(canTransition('nope', 'delivered')).toBe(false);
  });
});

describe('payment transitions', () => {
  it('collects cash on delivery', () => {
    expect(canChangePayment('cod', 'paid')).toBe(true);
  });
  it('only refunds a paid shipment', () => {
    expect(canChangePayment('paid', 'refunded')).toBe(true);
    expect(canChangePayment('cod', 'refunded')).toBe(false);
  });
  it('does not reopen a refunded or paid payment', () => {
    expect(canChangePayment('refunded', 'paid')).toBe(false);
    expect(canChangePayment('paid', 'cod')).toBe(false);
  });
  it('blocks payment changes on cancelled shipments except refunds', () => {
    expect(() => assertPaymentChange('cancelled', 'cod', 'paid')).toThrow();
    expect(() => assertPaymentChange('cancelled', 'paid', 'refunded')).not.toThrow();
  });
});

describe('csv', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('di "hola"')).toBe('"di ""hola"""');
    expect(csvCell('l1\nl2')).toBe('"l1\nl2"');
  });
  it('neutralizes spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('@cmd')).toBe("'@cmd");
  });
  it('renders null as empty and numbers as text', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(12.5)).toBe('12.5');
  });
  it('builds rows with a BOM and CRLF', () => {
    expect(toCsv(['a', 'b'], [[1, 2]])).toBe('\uFEFFa,b\r\n1,2');
  });
});

describe('lima time helpers', () => {
  it('uses the Lima calendar day, not UTC', () => {
    expect(limaDateKey(new Date('2026-03-02T02:00:00Z'))).toBe('2026-03-01');
    expect(limaDateKey(new Date('2026-03-02T06:00:00Z'))).toBe('2026-03-02');
  });
  it('day starts at 05:00 UTC', () => {
    expect(limaDayStart('2026-03-02').toISOString()).toBe('2026-03-02T05:00:00.000Z');
  });
  it('keeps a shipment registered at 22:23 Lima on the same Lima day', () => {
    expect(limaDateKey(new Date('2026-12-03T03:23:00Z'))).toBe('2026-12-02');
  });
  it('adds days across month boundaries', () => {
    expect(addDaysKey('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysKey('2026-03-01', -1)).toBe('2026-02-28');
  });
});

// ── New in the Worker ─────────────────────────────────────────────────────

describe('db datetime format', () => {
  it('round-trips with the TypeORM/sqlite text format', () => {
    const d = new Date('2026-12-02T21:15:31.887Z');
    expect(toDb(d)).toBe('2026-12-02 21:15:31.887');
    expect(fromDb('2026-12-02 21:15:31.887').toISOString()).toBe(d.toISOString());
  });
  it('reads rows written without milliseconds as UTC', () => {
    expect(fromDb('2026-12-03 03:49:19').toISOString()).toBe('2026-12-03T03:49:19.000Z');
  });
});

describe('shipment helpers', () => {
  it('masks the recipient name', () => {
    expect(maskName('María López Torres')).toBe('María T.');
    expect(maskName('Cher')).toBe('Cher');
  });
  it('fills a default location per status', () => {
    expect(defaultLocation('in_transit', 'Tarapoto')).toBe('En ruta a Tarapoto');
    expect(defaultLocation('arrived', 'Tarapoto')).toBe('Almacén Tarapoto');
    expect(defaultLocation('registered', 'Tarapoto')).toBeNull();
  });
});

describe('crypto', () => {
  it('hashes refresh tokens with sha256 hex', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('verifies PBKDF2 passwords and rejects wrong ones or unknown formats', async () => {
    const stored = await hashPassword('correct horse');
    expect(stored).toMatch(/^pbkdf2_sha256\$100000\$/);
    expect(await verifyPassword('correct horse', stored)).toBe(true);
    expect(await verifyPassword('wrong', stored)).toBe(false);
    expect(await verifyPassword('x', '$2a$10$abcdefghijklmnopqrstuv')).toBe(false);
  });
});

describe('validator (class-validator compatible)', () => {
  const details = (fn: () => unknown): string[] => {
    try {
      fn();
    } catch (e) {
      return (e as HttpError).details ?? [];
    }
    return [];
  };

  it('prefixes nested messages and keeps the custom texts', () => {
    const d = details(() =>
      validate(createShipmentSchema, {
        sender: { name: 'Ana Pérez', dni: '123', phone: '812345678', email: 'a@b.pe', address: 'Av. Siempre Viva 742' },
        recipient: { name: 'Luis', phone: '912345678', city: 'Lima' },
        package: { size: 'M', weight: 1 },
      }),
    );
    expect(d).toContain('sender.DNI debe tener 8 dígitos numéricos');
    expect(d).toContain('sender.Celular debe ser 9 dígitos (formato peruano 9XXXXXXXX)');
    expect(d).toContain('recipient.Ciudad destino no válida');
  });

  it('rejects unknown properties at any level', () => {
    const d = details(() => validate(updateRateSchema, { price: 10, foo: 1 }));
    expect(d).toEqual(['property foo should not exist']);
  });

  it('reports missing nested objects like class-validator (no nested message for undefined)', () => {
    expect(details(() => validate(createShipmentSchema, {})).sort()).toEqual([
      'package should not be null or undefined',
      'recipient should not be null or undefined',
      'sender should not be null or undefined',
    ]);
    // A present but non-object value does get the nested message.
    expect(details(() => validate(createShipmentSchema, { sender: 'x', recipient: null, package: {} }))).toEqual(
      expect.arrayContaining([
        'nested property sender must be either object or array',
        'recipient should not be null or undefined',
        'nested property recipient must be either object or array',
      ]),
    );
  });

  it('converts numeric query params like @Type(() => Number)', () => {
    expect(validate(listShipmentsSchema, { page: '2', limit: '10' })).toEqual({ page: 2, limit: 10 });
    expect(details(() => validate(listShipmentsSchema, { limit: '1000' }))).toEqual(['limit must not be greater than 100']);
  });

  it('enforces maxDecimalPlaces', () => {
    expect(details(() => validate(updateRateSchema, { price: 10.123 }))).toHaveLength(1);
    expect(validate(updateRateSchema, { price: 10.12 })).toEqual({ price: 10.12 });
  });
});
