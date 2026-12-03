import { assertPaymentChange, canChangePayment } from './payment-status';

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
