import { badRequest } from '../lib/errors';

/**
 * Allowed payment moves. Cash on delivery (cod) is the default; once money is
 * collected it becomes paid, and only a paid shipment can be refunded.
 */
const PAYMENT_TRANSITIONS: Record<string, readonly string[]> = {
  cod: ['paid', 'pending'],
  pending: ['paid', 'cod'],
  paid: ['refunded'],
  refunded: [],
};

export function canChangePayment(from: string, to: string): boolean {
  return PAYMENT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertPaymentChange(shipmentStatus: string, from: string, to: string): void {
  if (shipmentStatus === 'cancelled' && to !== 'refunded') {
    throw badRequest('Un envío cancelado solo admite reembolso.', 'SHIPMENT_CANCELLED', 'payment_status');
  }
  if (!canChangePayment(from, to)) {
    throw badRequest(
      `No se puede pasar el pago de "${from}" a "${to}".`,
      'INVALID_PAYMENT_TRANSITION',
      'payment_status',
    );
  }
}
