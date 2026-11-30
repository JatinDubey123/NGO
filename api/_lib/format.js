import crypto from 'node:crypto'

// The site's own journey copy prices one warm meal at ₹100, so the wall and
// receipts speak in meals rather than raw rupees.
export const MEAL_COST_PAISE = 10_000

export function mealsFor(amountPaise) {
  return Math.max(1, Math.floor(Number(amountPaise || 0) / MEAL_COST_PAISE))
}

export function impactLabel(amountPaise, frequency = 'one-time') {
  const meals = mealsFor(amountPaise)
  return `Sponsored ${meals} meal${meals === 1 ? '' : 's'}${frequency === 'monthly' ? ' a month' : ''}`
}

export function formatINR(amountPaise) {
  const rupees = Number(amountPaise || 0) / 100
  return `₹${rupees.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
}

export function newReceiptRef() {
  const stamp = Date.now().toString(36).toUpperCase()
  const salt = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `JA-${stamp}-${salt}`
}

export function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return String(value ?? '').replace(/[&<>"']/g, (char) => map[char])
}
