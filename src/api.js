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

// Stored reasons only (profit is labor: «عائد صاحب العمل»). «مشتّت» (< 1% of the parent), «له تفصيل منفصل» and «لسه محتاج تفصيل» are computed.
export const END_REASONS = {
  labor: 'أجر عمالة',
  energy: 'طاقة',
  rent: 'إهلاك',
}

// Absolute URL for a product image (uploaded ones are served by the API under /api/uploads).
export const imageUrl = (src) => (src && src.startsWith('/api/') ? `${BASE}${src}` : src)

// Shrinks a photo in the browser (max 1600px, WebP) so it stays well under the server's 1MB limit, then uploads it.
export async function uploadImage(id, file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  let blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.85))
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
  const res = await fetch(`${BASE}/api/products/${id}/image`, {
    method: 'POST',
    headers: { 'Content-Type': blob.type, Authorization: `Bearer ${getToken()}` },
    body: blob,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const err = new Error(res.status === 413 ? 'الصورة كبيرة أوي' : data.message || 'الرفع ما نجحش')
    err.status = res.status
    throw err
  }
  return data.image
}
