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

export const KINDS = {
  product: 'منتج (يتفرع)',
  labor: 'عمالة',
  energy: 'طاقة',
  other: 'مدخل آخر',
}
