import { BadRequestException } from '@nestjs/common';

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

export function assertPaymentChange(
  shipmentStatus: string,
  from: string,
  to: string,
): void {
  if (shipmentStatus === 'cancelled' && to !== 'refunded') {
    throw new BadRequestException({
      code: 'SHIPMENT_CANCELLED',
      message: 'Un envío cancelado solo admite reembolso.',
      field: 'payment_status',
    });
  }
  if (!canChangePayment(from, to)) {
    throw new BadRequestException({
      code: 'INVALID_PAYMENT_TRANSITION',
      message: `No se puede pasar el pago de "${from}" a "${to}".`,
      field: 'payment_status',
    });
  }
}
