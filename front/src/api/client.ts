const API_BASE = import.meta.env.VITE_API_URL ?? '';

export async function api<T>(
  path: string,
  options?: RequestInit & { parse?: 'json' | 'text' }
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body?.error ?? body?.message ?? res.statusText, body);
  }
  const parse = options?.parse ?? 'json';
  return (parse === 'json' ? res.json() : res.text()) as Promise<T>;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface PricingResponse {
  success: boolean;
  data: Array<{
    destination: string;
    rates: Array<{ size: string; price: number; weight_limit: number | null }>;
  }>;
}

export interface CreateShipmentBody {
  sender: { name: string; dni: string; phone: string; email: string; address: string };
  recipient: { name: string; phone: string; city: string };
  package: { size: string; weight: number; description?: string };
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
  access_token: string;
}

export interface ShipmentListItem {
  id: string;
  tracking_code: string;
  sender_name: string;
  destination_city: string;
  package_weight: number;
  price: number;
  status: string;
  payment_status: string;
  created_at: string;
}

export interface AdminShipmentsResponse {
  success: boolean;
  data: ShipmentListItem[];
}

export interface UpdateStatusBody {
  status: string;
  location?: string;
  eta_date?: string;
  notes?: string;
}

export function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('zeus_admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}
