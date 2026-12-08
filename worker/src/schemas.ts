/**
 * Request schemas. One-to-one translation of the NestJS DTOs in back/src/** /dto,
 * including their custom messages.
 */
import { v, type Schema } from './lib/validation';
import { PACKAGE_SIZES, PAYMENT_STATUSES, SHIPMENT_KINDS, SHIPMENT_STATUSES, CITIES } from './domain/constants';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ADMIN_STATUSES = ['in_transit', 'arrived', 'delivered'] as const;

// ── Public ────────────────────────────────────────────────────────────────

export interface CreateShipmentInput {
  sender: { name: string; dni: string; phone: string; email: string; address: string };
  recipient: { name: string; phone: string; city: string };
  /** kind defaults to 'paquete' so clients that predate it keep working. */
  package: { size: string; weight: number; description?: string; kind?: string };
}

export const createShipmentSchema: Schema = {
  sender: {
    checks: [v.isDefined()],
    nested: {
      name: { checks: [v.isString(), v.minLength(3, 'Nombre debe tener al menos 3 caracteres'), v.maxLength(100)] },
      dni: { checks: [v.isString(), v.matches(/^\d{8}$/, 'DNI debe tener 8 dígitos numéricos')] },
      phone: {
        checks: [v.isString(), v.matches(/^9\d{8}$/, 'Celular debe ser 9 dígitos (formato peruano 9XXXXXXXX)')],
      },
      email: { checks: [v.isEmail()] },
      address: { checks: [v.isString(), v.minLength(10), v.maxLength(200)] },
    },
  },
  recipient: {
    checks: [v.isDefined()],
    nested: {
      name: { checks: [v.isString(), v.minLength(3), v.maxLength(255)] },
      phone: { checks: [v.isString(), v.matches(/^9\d{8}$/)] },
      city: { checks: [v.isString(), v.isIn(CITIES, 'Ciudad destino no válida')] },
    },
  },
  package: {
    checks: [v.isDefined()],
    nested: {
      size: { checks: [v.isString(), v.isIn(PACKAGE_SIZES)] },
      weight: { checks: [v.isNumber(), v.min(0.01, 'Peso debe ser mayor a 0'), v.max(10, 'Peso máximo 10 kg')] },
      description: { optional: true, checks: [v.isString(), v.maxLength(500)] },
      kind: { optional: true, checks: [v.isString(), v.isIn(SHIPMENT_KINDS, 'Tipo de envío no válido')] },
    },
  },
};

export interface CalculatePriceInput {
  destination: string;
  size: string;
  weight_kg: number;
}

export const calculatePriceSchema: Schema = {
  destination: { checks: [v.isString()] },
  size: { checks: [v.isString()] },
  weight_kg: { checks: [v.isNumber(), v.min(0)] },
};

// ── Auth ──────────────────────────────────────────────────────────────────

export interface LoginInput {
  email: string;
  password: string;
}

export const loginSchema: Schema = {
  email: { checks: [v.isEmail()] },
  password: { checks: [v.isString(), v.minLength(6)] },
};

// ── Admin ─────────────────────────────────────────────────────────────────

export interface ListShipmentsInput {
  status?: string;
  payment_status?: string;
  destination?: string;
  from?: string;
  to?: string;
  search?: string;
  sort?: string;
  order?: 'ASC' | 'DESC';
  page?: number;
  limit?: number;
}

export const SORT_KEYS = ['created_at', 'price', 'status', 'destination', 'tracking_code'] as const;

export const listShipmentsSchema: Schema = {
  status: { optional: true, checks: [v.isIn(SHIPMENT_STATUSES)] },
  payment_status: { optional: true, checks: [v.isIn(PAYMENT_STATUSES)] },
  destination: { optional: true, checks: [v.isString(), v.maxLength(100)] },
  from: { optional: true, checks: [v.matches(DATE, 'from debe tener formato YYYY-MM-DD')] },
  to: { optional: true, checks: [v.matches(DATE, 'to debe tener formato YYYY-MM-DD')] },
  search: { optional: true, checks: [v.isString(), v.maxLength(100)] },
  sort: { optional: true, checks: [v.isIn(SORT_KEYS)] },
  order: { optional: true, checks: [v.isIn(['ASC', 'DESC'])] },
  page: { optional: true, toNumber: true, checks: [v.isInt(), v.min(1)] },
  limit: { optional: true, toNumber: true, checks: [v.isInt(), v.min(1), v.max(100)] },
};

export interface UpdateStatusInput {
  status: string;
  location?: string;
  eta_date?: string;
  notes?: string;
}

export const updateStatusSchema: Schema = {
  status: { checks: [v.isString(), v.isIn(ADMIN_STATUSES)] },
  location: { optional: true, checks: [v.isString(), v.maxLength(255)] },
  eta_date: { optional: true, checks: [v.matches(DATE, 'eta_date debe tener formato YYYY-MM-DD')] },
  notes: { optional: true, checks: [v.isString(), v.maxLength(500)] },
};

export interface BulkStatusInput {
  ids: string[];
  status: string;
  location?: string;
  notes?: string;
}

export const bulkStatusSchema: Schema = {
  ids: { checks: [v.isArray(), v.arrayMinSize(1), v.arrayMaxSize(100), v.eachUuid()] },
  status: { checks: [v.isIn(ADMIN_STATUSES)] },
  location: { optional: true, checks: [v.isString(), v.maxLength(255)] },
  notes: { optional: true, checks: [v.isString(), v.maxLength(500)] },
};

export interface UpdatePaymentInput {
  payment_status: string;
  notes?: string;
}

export const updatePaymentSchema: Schema = {
  payment_status: { checks: [v.isString(), v.isIn(PAYMENT_STATUSES)] },
  notes: { optional: true, checks: [v.isString()] },
};

export interface CancelShipmentInput {
  reason: string;
}

export const cancelShipmentSchema: Schema = {
  reason: { checks: [v.isString(), v.minLength(5)] },
};

export interface AddNoteInput {
  note: string;
}

export const addNoteSchema: Schema = {
  note: { checks: [v.isString(), v.minLength(3), v.maxLength(500)] },
};

export interface UpdateRateInput {
  price?: number;
  active?: boolean;
}

export const updateRateSchema: Schema = {
  price: { optional: true, checks: [v.isNumber({ maxDecimalPlaces: 2 }), v.min(0.5), v.max(1000)] },
  active: { optional: true, checks: [v.isBoolean()] },
};
