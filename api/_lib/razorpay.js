import crypto from 'node:crypto'
import { assertEnv } from './env.js'

const API = 'https://api.razorpay.com/v1'

async function rzp(path, { method = 'GET', body } = {}) {
  assertEnv(['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'])
  const auth = Buffer.from(
    `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
  ).toString('base64')

  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      const blocked = new Error(
        'Razorpay rejected the API keys. Check that RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are a matching test-mode pair.',
      )
      blocked.statusCode = 500
      blocked.configMissing = true
      blocked.razorpay = data
      throw blocked
    }

    const error = new Error(
      `Razorpay ${method} ${path} failed: ${data?.error?.description || response.statusText}`,
    )
    error.statusCode = 502
    error.razorpay = data
    throw error
  }
  return data
}

export const createOrder = ({ amountPaise, receipt, notes }) =>
  rzp('/orders', { method: 'POST', body: { amount: amountPaise, currency: 'INR', receipt, notes } })

export const fetchPlan = (planId) => rzp(`/plans/${encodeURIComponent(planId)}`)

export const createSubscription = ({ planId, totalCount, notes, email, phone }) =>
  rzp('/subscriptions', {
    method: 'POST',
    body: {
      plan_id: planId,
      total_count: totalCount,
      customer_notify: 1,
      notes,
      ...(email ? { notify_info: { notify_email: email, notify_phone: phone || '' } } : {}),
    },
  })

export const fetchPayment = (paymentId) => rzp(`/payments/${encodeURIComponent(paymentId)}`)

export const capturePayment = (paymentId, amountPaise) =>
  rzp(`/payments/${encodeURIComponent(paymentId)}/capture`, {
    method: 'POST',
    body: { amount: amountPaise, currency: 'INR' },
  })

export const refundPayment = (paymentId, amountPaise) =>
  rzp(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: { ...(amountPaise ? { amount: amountPaise } : {}), speed: 'normal' },
  })

function safeEqual(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  if (left.length !== right.length) return false
  return crypto.timingSafeEqual(left, right)
}

function hmac(payload) {
  assertEnv(['RAZORPAY_KEY_SECRET'])
  return crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(payload).digest('hex')
}

// Razorpay signs `order_id|payment_id` for orders and
// `payment_id|subscription_id` for subscriptions. We accept either.
export function verifyPaymentSignature({ parentId, paymentId, signature }) {
  if (!parentId || !paymentId || !signature) return false
  return (
    safeEqual(hmac(`${parentId}|${paymentId}`), signature) ||
    safeEqual(hmac(`${paymentId}|${parentId}`), signature)
  )
}

export function verifyWebhookSignature(payload, signature) {
  if (!signature) return false
  assertEnv(['RAZORPAY_WEBHOOK_SECRET'])
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex')
  return safeEqual(expected, signature)
}
