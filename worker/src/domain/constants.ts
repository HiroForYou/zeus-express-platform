export const PACKAGE_SIZES = ['envelope', 'XXS', 'XS', 'S', 'M', 'L'] as const;
export type PackageSize = (typeof PACKAGE_SIZES)[number];

export const SHIPMENT_STATUSES = ['registered', 'in_transit', 'arrived', 'delivered', 'cancelled'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'paid', 'cod', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface Destination {
  /** Name shown to customers and stored in shipments / pricing_rates. */
  name: string;
  department: string;
  province: string;
  /** Official district. Some destinations are towns inside another district (Mantaro -> Pichari). */
  district: string;
}

/**
 * Destinations served from Lima. Prices live in pricing_rates (editable from the admin);
 * this list is the whitelist for new shipments and the location shown in the destination picker.
 */
export const DESTINATIONS: readonly Destination[] = [
  { name: 'Tarapoto', department: 'San Martín', province: 'San Martín', district: 'Tarapoto' },
  { name: 'Cajamarca', department: 'Cajamarca', province: 'Cajamarca', district: 'Cajamarca' },
  { name: 'Ayacucho', department: 'Ayacucho', province: 'Huamanga', district: 'Ayacucho' },
  // Huánuco - Ucayali corridor
  { name: 'Huánuco', department: 'Huánuco', province: 'Huánuco', district: 'Huánuco' },
  { name: 'Tingo María', department: 'Huánuco', province: 'Leoncio Prado', district: 'Rupa-Rupa' },
  { name: 'Aguaytía', department: 'Ucayali', province: 'Padre Abad', district: 'Padre Abad' },
  { name: 'San Alejandro', department: 'Ucayali', province: 'Padre Abad', district: 'Irazola' },
  { name: 'Neshuya', department: 'Ucayali', province: 'Padre Abad', district: 'Neshuya' },
  { name: 'Curimaná', department: 'Ucayali', province: 'Padre Abad', district: 'Curimaná' },
  { name: 'Pucallpa', department: 'Ucayali', province: 'Coronel Portillo', district: 'Callería' },
  // Ayacucho - VRAEM corridor
  { name: 'Huanta', department: 'Ayacucho', province: 'Huanta', district: 'Huanta' },
  { name: 'San Miguel', department: 'Ayacucho', province: 'La Mar', district: 'San Miguel' },
  { name: 'Tambo', department: 'Ayacucho', province: 'La Mar', district: 'Tambo' },
  { name: 'San Francisco', department: 'Ayacucho', province: 'La Mar', district: 'Ayna' },
  { name: 'Santa Rosa', department: 'Ayacucho', province: 'La Mar', district: 'Santa Rosa' },
  { name: 'Samugari', department: 'Ayacucho', province: 'La Mar', district: 'Samugari' },
  { name: 'Sivia', department: 'Ayacucho', province: 'Huanta', district: 'Sivia' },
  { name: 'Llochegua', department: 'Ayacucho', province: 'Huanta', district: 'Llochegua' },
  { name: 'Canayre', department: 'Ayacucho', province: 'Huanta', district: 'Canayre' },
  { name: 'Kimbiri', department: 'Cusco', province: 'La Convención', district: 'Kimbiri' },
  { name: 'Pichari', department: 'Cusco', province: 'La Convención', district: 'Pichari' },
  { name: 'Mantaro', department: 'Cusco', province: 'La Convención', district: 'Pichari' },
];

export const CITIES: readonly string[] = DESTINATIONS.map((d) => d.name);

export const DESTINATION_BY_NAME = new Map(DESTINATIONS.map((d) => [d.name, d]));

/** "Tipo de envío" chosen by the sender. */
export const SHIPMENT_KINDS = ['paquete', 'encomienda'] as const;
export type ShipmentKind = (typeof SHIPMENT_KINDS)[number];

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
