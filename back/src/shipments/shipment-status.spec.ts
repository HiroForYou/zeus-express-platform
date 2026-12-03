import { assertTransition, canTransition } from './shipment-status';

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
