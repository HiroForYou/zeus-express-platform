export const STATUS_LABELS: Record<string, string> = {
  registered: 'Registrado',
  in_transit: 'En camino',
  arrived: 'En destino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

export const PAYMENT_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  cod: 'Contra entrega',
  refunded: 'Reembolsado',
};

/** Happy-path order, used by the tracking progress bar. */
export const STATUS_FLOW = ['registered', 'in_transit', 'arrived', 'delivered'] as const;

/** Mirrors the backend rules (shipment-status.ts / payment-status.ts). The API is the source of truth. */
export const NEXT_STATUSES: Record<string, string[]> = {
  registered: ['in_transit'],
  in_transit: ['arrived', 'delivered'],
  arrived: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const NEXT_PAYMENT: Record<string, string[]> = {
  cod: ['paid'],
  pending: ['paid'],
  paid: ['refunded'],
  refunded: [],
};

export const SIZE_OPTIONS = [
  { id: 'envelope', label: 'Sobre', hint: 'Documentos' },
  { id: 'XXS', label: 'XXS', hint: 'hasta 0.25 kg' },
  { id: 'XS', label: 'XS', hint: 'hasta 0.5 kg' },
  { id: 'S', label: 'S', hint: 'hasta 2 kg' },
  { id: 'M', label: 'M', hint: 'hasta 5 kg' },
  { id: 'L', label: 'L', hint: 'hasta 10 kg' },
] as const;
