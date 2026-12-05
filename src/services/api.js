const API_URL_KEY = 'editorlabel_api_url'
const TOKEN_KEY = 'editorlabel_sanctum_token'

export function normalizeApiUrl(rawUrl) {
  if (!rawUrl) return ''
  let clean = String(rawUrl).trim().replace(/\/+$/, '')
  // Jika user menempelkan URL beserta `/api` di akhir, rapikan agar tidak dobel `/api/api`
  clean = clean.replace(/\/api$/i, '')
  return clean
}

export function getDefaultApiUrl() {
  return import.meta.env.VITE_API_URL
    ? normalizeApiUrl(import.meta.env.VITE_API_URL)
    : 'http://127.0.0.1:8000'
}

export function getApiUrl() {
  const stored = localStorage.getItem(API_URL_KEY)
  if (stored) {
    const normalized = normalizeApiUrl(stored)
    if (normalized !== stored) localStorage.setItem(API_URL_KEY, normalized)
    return normalized
  }
  return getDefaultApiUrl()
}

export function setApiUrl(url) {
  const clean = normalizeApiUrl(url)
  localStorage.setItem(API_URL_KEY, clean)
  return clean
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export function isAuthenticated() {
  return !!getToken()
}

async function request(method, path, body = null, { withAuth = true } = {}) {
  const baseUrl = getApiUrl()
  if (!baseUrl) {
    throw new Error('Endpoint API belum diatur')
  }

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (withAuth && getToken()) {
    headers.Authorization = `Bearer ${getToken()}`
  }

  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  })

  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(`Respons server bukan JSON (HTTP ${res.status})`)
  }

  if (!res.ok) {
    if (res.status === 401 && withAuth) {
      clearToken()
    }
    const validationErrors = json?.errors
      ? Object.values(json.errors).flat().join(', ')
      : ''
    const msg = validationErrors || json?.message || json?.error || `HTTP ${res.status}`
    const err = new Error(msg)
    err.status = res.status
    throw err
  }

  return json
}

export const labelApi = {
  async login(identity, password, apiUrl = null) {
    if (apiUrl) setApiUrl(apiUrl)
    const res = await request('POST', '/auth/login', { identity, password }, { withAuth: false })
    const token = res?.data?.access_token
    if (!token) {
      throw new Error('Token akses tidak ditemukan pada respons login')
    }
    setToken(token)
    return res.data
  },

  async me() {
    return request('GET', '/auth/me')
  },

  async logout() {
    try {
      await request('POST', '/auth/logout')
    } catch {
      // Abaikan error network saat logout lokal
    } finally {
      clearToken()
    }
  },

  getPresets() {
    return request('GET', '/inventaris/label/presets')
  },

  getModels() {
    return request('GET', '/inventaris/label/models')
  },

  refreshModels() {
    return request('POST', '/inventaris/label/models/refresh')
  },

  getModelFields(model) {
    const qs = new URLSearchParams({ model }).toString()
    return request('GET', `/inventaris/label/models/fields?${qs}`)
  },

  resolvePreview(sources, context = {}) {
    return request('POST', '/inventaris/label/resolve-preview', { sources, context })
  },

  getTemplates(params = {}) {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    )
    const qs = new URLSearchParams(cleanParams).toString()
    return request('GET', `/inventaris/label/templates${qs ? `?${qs}` : ''}`)
  },

  getTemplate(id) {
    return request('GET', `/inventaris/label/templates/${id}`)
  },

  saveTemplate(payload, id = null) {
    if (id) return request('PUT', `/inventaris/label/templates/${id}`, payload)
    return request('POST', '/inventaris/label/templates', payload)
  },

  deleteTemplate(id) {
    return request('DELETE', `/inventaris/label/templates/${id}`)
  },
}
