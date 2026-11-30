export class HttpError extends Error {
  constructor(statusCode, message, details) {
    super(message)
    this.statusCode = statusCode
    this.details = details
  }
}

export function json(res, status, body, headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value)
  res.end(JSON.stringify(body))
}

export function fail(res, status, message, details) {
  json(res, status, { error: message, ...(details ? { details } : {}) })
}

export function guard(handler) {
  return async function guarded(req, res) {
    try {
      await handler(req, res)
    } catch (error) {
      const status = error.statusCode || 500
      const expected = error instanceof HttpError || error.configMissing
      if (status >= 500 && !expected) console.error('[api]', error)
      const message =
        status >= 500 && !expected
          ? 'Something went wrong on our side. Please try again.'
          : error.message
      json(res, status, { error: message, ...(error.details ? { details: error.details } : {}) })
    }
  }
}

export function requireMethod(req, method) {
  if (req.method !== method) {
    throw new HttpError(405, `Use ${method} for this endpoint.`)
  }
}

function parseBody(raw) {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.')
  }
}

export async function readJson(req) {
  const body = req.body
  if (Buffer.isBuffer(body)) return parseBody(body.toString('utf8'))
  if (typeof body === 'string') return parseBody(body)
  if (body && typeof body === 'object') return body
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return parseBody(Buffer.concat(chunks).toString('utf8'))
}

// Razorpay signs the exact bytes it sent. Vercel parses JSON bodies, so we
// reconstruct a compact string for the HMAC check (Razorpay posts minified JSON).
export async function rawBody(req) {
  if (typeof req.body === 'string') return req.body
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8')
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body)
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

export function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.length > 0) return forwarded.split(',')[0].trim()
  return req.socket?.remoteAddress || 'unknown'
}

const buckets = new Map()

// Best-effort, per-instance limiter. Enough to stop accidental floods on a
// small site; swap for Upstash/Redis if this ever needs to be exact.
export function rateLimit(req, name, max, windowMs = 60_000) {
  const key = `${name}:${clientIp(req)}`
  const now = Date.now()
  const entry = buckets.get(key)
  if (!entry || entry.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  entry.count += 1
  if (entry.count > max) {
    throw new HttpError(429, 'Too many requests. Please wait a minute and try again.')
  }
}
