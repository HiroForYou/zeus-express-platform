import { badRequest } from '../lib/errors';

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
    throw badRequest(`No se puede pasar de "${from}" a "${to}".`, 'INVALID_STATUS_TRANSITION', 'status');
  }
}

/** Where a shipment is, when the operator does not say. */
export function defaultLocation(status: string, city: string): string | null {
  switch (status) {
    case 'in_transit':
      return `En ruta a ${city}`;
    case 'arrived':
      return `Almacén ${city}`;
    case 'delivered':
      return city;
    default:
      return null;
  }
}

/** "María López Torres" -> "María T." so the public tracker does not expose full names. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
