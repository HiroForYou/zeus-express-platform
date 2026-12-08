const API_BASE = import.meta.env.VITE_API_URL ?? '';
const TOKEN_KEY = 'zeus_admin_token';
export const SESSION_EXPIRED = 'zeus:session-expired';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Reads the API error contract: { success:false, error:{ code, message } }. */
function toApiError(status: number, statusText: string, body: unknown): ApiError {
  const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
  const legacy = (body as { message?: string } | null)?.message;
  return new ApiError(status, err?.message ?? legacy ?? statusText, err?.code, body);
}

/** Friendly message for any thrown value. Network failures get a dedicated text. */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';
    if (err.status >= 500) return fallback;
    return err.message || fallback;
  }
  return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
}

export async function api<T>(
  path: string,
  options?: RequestInit & { parse?: 'json' | 'text' },
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw toApiError(res.status, res.statusText, body);
  }
  const parse = options?.parse ?? 'json';
  return (parse === 'json' ? res.json() : res.text()) as Promise<T>;
}

/* ---------- Admin session ---------- */

export const adminSession = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let refreshing: Promise<boolean> | null = null;

/** Exchanges the httpOnly refresh cookie for a new access token. Shared between concurrent calls. */
function refreshAccessToken(): Promise<boolean> {
  refreshing ??= api<{ data: { accessToken: string } }>('/api/admin/auth/refresh', { method: 'POST' })
    .then((r) => {
      adminSession.set(r.data.accessToken);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Authenticated call. On 401 it refreshes the token once and retries before giving up. */
export async function adminApi<T>(path: string, options?: RequestInit): Promise<T> {
  const call = () =>
    api<T>(path, {
      ...options,
      headers: { ...options?.headers, Authorization: `Bearer ${adminSession.get() ?? ''}` },
    });
  try {
    return await call();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      if (await refreshAccessToken()) return call();
      // Session is really over: let the admin shell send the user to login.
      adminSession.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    throw err;
  }
}

/** Downloads an authenticated file (the browser cannot attach the Bearer header to a plain link). */
export async function adminDownload(path: string, filename: string): Promise<void> {
  const call = () =>
    fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${adminSession.get() ?? ''}` }, credentials: 'include' });
  let res = await call();
  if (res.status === 401 && (await refreshAccessToken())) res = await call();
  if (!res.ok) throw toApiError(res.status, res.statusText, await res.json().catch(() => ({})));
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function adminLogout(): Promise<void> {
  try {
    await api('/api/admin/auth/logout', { method: 'POST' });
  } catch {
    /* the local session is cleared regardless */
  }
  adminSession.clear();
}

/* ---------- Types ---------- */

export interface PricingResponse {
  success: boolean;
  data: Array<{
    destination: string;
    department: string | null;
    province: string | null;
    district: string | null;
    rates: Array<{ size: string; price: number; weight_limit: number | null }>;
  }>;
}

export type ShipmentKind = 'paquete' | 'encomienda';

export interface CreateShipmentBody {
  sender: { name: string; dni: string; phone: string; email: string; address: string };
  recipient: { name: string; phone: string; city: string };
  package: { size: string; weight: number; description?: string; kind: ShipmentKind };
}

export interface CreateShipmentResponse {
  success: boolean;
  data: { tracking_code: string; price: number };
  message: string;
}

export interface TrackResponse {
  success: boolean;
  data: {
    tracking_code: string;
    status: string;
    origin: string;
    destination: string;
    recipient_name: string;
    current_location: string | null;
    eta_date: string | null;
    created_at: string;
    timeline: Array<{
      status: string;
      timestamp: string;
      location: string | null;
      notes: string | null;
    }>;
  };
}

export interface LoginResponse {
  success: boolean;
  data: { accessToken: string };
}

export interface ShipmentListItem {
  id: string;
  tracking_code: string;
  sender_name: string;
  recipient_name: string;
  destination_city: string;
  package_size: string;
  package_weight: number;
  price: number;
  status: string;
  payment_status: string;
  created_at: string;
}

export interface AdminShipmentsResponse {
  success: boolean;
  meta: { total: number; page: number; limit: number; total_pages: number };
  data: ShipmentListItem[];
}

export interface HistoryItem {
  status: string;
  location: string | null;
  notes: string | null;
  internal: boolean;
  actor: string | null;
  created_at: string;
}

export interface ShipmentDetail extends ShipmentListItem {
  sender_dni: string | null;
  sender_phone: string;
  sender_email: string | null;
  origin_address: string;
  recipient_phone: string;
  destination_address: string | null;
  package_description: string | null;
  shipment_kind: ShipmentKind;
  weight_limit: number | null;
  current_location: string | null;
  eta_date: string | null;
  payment_method: string | null;
  payment_date: string | null;
  delivered_at: string | null;
  updated_at: string;
  history: HistoryItem[];
}

export interface DashboardData {
  registered_today: number;
  in_transit: number;
  delivered_today: number;
  totals: { shipments: number; by_status: Record<string, number> };
  revenue: { collected: number; to_collect: number };
  avg_delivery_hours: number | null;
  series: Array<{ date: string; created: number; delivered: number; revenue: number }>;
  top_destinations: Array<{ destination: string; shipments: number; revenue: number }>;
  late: Array<{ id: string; tracking_code: string; destination_city: string; status: string; eta_date: string }>;
  recent: Array<{ id: string; tracking_code: string; status: string; destination_city: string; price: number; created_at: string }>;
}

export interface DashboardResponse {
  success: boolean;
  data: DashboardData;
}

export interface RateRow {
  id: string;
  destination: string;
  size: string;
  price: number;
  active: boolean;
  updated_at: string;
}

export interface BulkResult {
  updated: string[];
  failed: Array<{ id: string; reason: string }>;
}

export interface AdminMe {
  id: string;
  email: string;
  full_name: string;
}

export interface UpdateStatusBody {
  status: string;
  location?: string;
  eta_date?: string;
  notes?: string;
}
