import { assertEnv } from './env.js'

function config() {
  assertEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])
  return {
    url: String(process.env.SUPABASE_URL).replace(/\/+$/, ''),
    key: process.env.SUPABASE_SERVICE_ROLE_KEY,
  }
}

export async function sb(table, options = {}) {
  const { method = 'GET', query = '', body, prefer } = options
  const { url, key } = config()
  const response = await fetch(`${url}/rest/v1/${table}${query ? `?${query}` : ''}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!response.ok) {
    const message =
      data && typeof data === 'object'
        ? data.message || data.hint || data.error_description || JSON.stringify(data)
        : String(data || response.statusText)
    const error = new Error(`Supabase ${method} ${table}: ${message}`)
    error.statusCode = 500
    throw error
  }
  return data
}

export const select = (table, query) => sb(table, { query })

export const insert = (table, rows, { onConflict, ignoreDuplicates = true } = {}) =>
  sb(table, {
    method: 'POST',
    query: onConflict ? `on_conflict=${encodeURIComponent(onConflict)}` : '',
    body: rows,
    prefer: `return=representation${ignoreDuplicates ? ',resolution=ignore-duplicates' : ''}`,
  })

export const update = (table, query, patch) =>
  sb(table, { method: 'PATCH', query, body: patch, prefer: 'return=representation' })

export const enc = (value) => encodeURIComponent(String(value))
