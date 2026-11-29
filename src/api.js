const BASE = import.meta.env.VITE_API_URL || ''
const KEY = 'fs-admin-token'

export const getToken = () => { try { return localStorage.getItem(KEY) || '' } catch { return '' } }
export const setToken = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY) } catch { /* ignore */ } }

export async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token ?? getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(data.message || 'حصل خطأ، حاول تاني')
    err.status = res.status
    throw err
  }
  return data
}

export const WEB_URL = import.meta.env.VITE_WEB_URL || 'https://feasibility.zad-shipping.com'

export const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d
export const fmt = (n) => `${round(n, 2)}%`

export const END_REASONS = {
  labor: 'أجر عمالة',
  energy: 'طاقة / وقود',
  rent: 'إيجار',
  raw: 'خامة أولية',
  packaging: 'مستلزم تعبئة',
  service: 'خدمة خارجية',
  profit: 'هامش ربح',
  linked: 'له تفصيل منفصل',
  pending: 'لسه محتاج تفصيل',
}
