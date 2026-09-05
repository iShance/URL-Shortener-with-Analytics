const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8787';
export const SHORT_DOMAIN = import.meta.env.VITE_SHORT_DOMAIN || 'go.ishance.com';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/login';
    throw new Error('Unauthorized');
  }

  return res.json();
}

export interface Link {
  id: string;
  original: string;
  created_at: string;
  expires_at: string | null;
  is_active: boolean | number;
  password_hash: string | null;
  total_clicks: number;
}

export interface ClickRecord {
  id: number;
  link_id: string;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  referrer: string | null;
  clicked_at: string;
}

export interface AnalyticsData {
  clicks: ClickRecord[];
  byDate: { date: string; total: number }[];
  byCountry: { country: string; total: number }[];
  byDevice: { device: string; total: number }[];
  byBrowser: { browser: string; total: number }[];
  byReferrer: { referrer: string; total: number }[];
  total: number;
}

export function getHealth(): Promise<{ status: string; authRequired?: boolean }> {
  return request('/api/health');
}

export function login(password: string): Promise<{ token: string }> {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function getLinks(): Promise<Link[]> {
  return request('/api/links');
}

export function getLink(id: string): Promise<Link> {
  return request(`/api/links/${id}`);
}

export function createLink(data: {
  original: string;
  customSlug?: string;
  expiresAt?: string;
  password?: string;
}): Promise<{ id: string; original: string }> {
  return request('/api/links', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateLink(
  id: string,
  data: { original?: string; is_active?: boolean; expiresAt?: string }
): Promise<{ success: boolean }> {
  return request(`/api/links/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteLink(id: string): Promise<{ success: boolean }> {
  return request(`/api/links/${id}`, {
    method: 'DELETE',
  });
}

export function getAnalytics(
  linkId: string,
  from?: string,
  to?: string
): Promise<AnalyticsData> {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  return request(`/api/analytics/${linkId}${qs ? `?${qs}` : ''}`);
}
