import { HttpError } from './http.js'

export const MIN_AMOUNT_PAISE = 10_000
export const MAX_AMOUNT_PAISE = 50_000_000

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function amountToPaise(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value * 100)
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^\d.]/g, '')
    if (!cleaned) return 0
    return Math.round(Number(cleaned) * 100)
  }
  return 0
}

export function cleanName(value) {
  const text = String(value ?? '')
  let cleaned = ''
  for (const char of text) {
    const code = char.codePointAt(0)
    cleaned += code < 32 || code === 127 ? ' ' : char
  }
  return cleaned.replace(/\s+/g, ' ').trim()
}

export function isEmail(value) {
  const email = String(value ?? '').trim().toLowerCase()
  return email.length <= 160 && EMAIL_RE.test(email)
}

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function validateDonation(body) {
  const amountPaise = amountToPaise(body.amount)
  if (!Number.isFinite(amountPaise) || amountPaise < MIN_AMOUNT_PAISE) {
    throw new HttpError(400, 'Please give at least ₹100.')
  }
  if (amountPaise > MAX_AMOUNT_PAISE) {
    throw new HttpError(400, 'For gifts above ₹5,00,000 please write to us directly.')
  }

  const frequency = body.frequency === 'monthly' ? 'monthly' : 'one-time'
  const name = cleanName(body.name)
  if (name.length < 2 || name.length > 80) {
    throw new HttpError(400, 'Please enter the name we should thank (2-80 characters).')
  }

  if (!isEmail(body.email)) {
    throw new HttpError(400, 'Please enter a valid email address for your receipt.')
  }

  const phone = String(body.phone ?? '').replace(/[^\d+]/g, '').slice(0, 16)
  const consentPublic = body.consentPublic === true || body.consentPublic === 'true'
  const isAnonymous = consentPublic && (body.isAnonymous === true || body.isAnonymous === 'true')

  return {
    amountPaise,
    frequency,
    name,
    email: normalizeEmail(body.email),
    phone,
    consentPublic,
    isAnonymous,
    displayName: consentPublic && !isAnonymous ? name : null,
  }
}
