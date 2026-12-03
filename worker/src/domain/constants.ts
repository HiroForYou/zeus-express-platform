export const PACKAGE_SIZES = ['envelope', 'XXS', 'XS', 'S', 'M', 'L'] as const;
export type PackageSize = (typeof PACKAGE_SIZES)[number];

export const SHIPMENT_STATUSES = ['registered', 'in_transit', 'arrived', 'delivered', 'cancelled'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'cod', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const CITIES = ['Tarapoto', 'Pucallpa', 'Ayacucho', 'Pichari', 'San Francisco', 'Cajamarca'] as const;

/** Max weight in kg per package size. null = no limit (documents). */
export const WEIGHT_LIMITS: Record<string, number | null> = {
  envelope: null,
  XXS: 0.25,
  XS: 0.5,
  S: 2,
  M: 5,
  L: 10,
};

/** Prefix that marks a history entry as staff-only. */
export const INTERNAL_PREFIX = '[interno] ';
