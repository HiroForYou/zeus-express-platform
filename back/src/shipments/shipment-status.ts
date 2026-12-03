import { BadRequestException } from '@nestjs/common';

/**
 * Allowed shipment lifecycle. Keeping it in one pure table makes the rule
 * testable and prevents nonsense moves such as delivered -> in_transit.
 */
const TRANSITIONS: Record<string, readonly string[]> = {
  registered: ['in_transit', 'cancelled'],
  in_transit: ['arrived', 'delivered'],
  arrived: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function canTransition(from: string, to: string): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: string, to: string): void {
  if (!canTransition(from, to)) {
    throw new BadRequestException({
      code: 'INVALID_STATUS_TRANSITION',
      message: `No se puede pasar de "${from}" a "${to}".`,
      field: 'status',
    });
  }
}
