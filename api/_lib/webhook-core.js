import { enc, insert, select, update } from './supabase.js'
import { impactLabel, newReceiptRef } from './format.js'

async function findByPaymentOrOrder({ paymentId, orderId }) {
  if (paymentId) {
    const rows = await select('donations', `payment_id=eq.${enc(paymentId)}&select=*&limit=1`)
    if (rows?.length) return rows[0]
  }
  if (orderId) {
    const rows = await select('donations', `order_id=eq.${enc(orderId)}&select=*&limit=1`)
    if (rows?.length) return rows[0]
  }
  return null
}

// Every monthly charge arrives as a fresh payment on the same subscription. The
// pending row created at checkout, and later the most recent charge, are what we
// copy donor details from.
async function findBySubscription(subscriptionId, { pendingOnly = false } = {}) {
  if (!subscriptionId) return null
  const pending = pendingOnly ? '&payment_id=is.null' : ''
  const rows = await select(
    'donations',
    `subscription_id=eq.${enc(subscriptionId)}&select=*&order=captured_at.desc.nullslast&limit=1${pending}`,
  )
  return rows?.[0] || null
}

export async function captureDonation({ payment, order }) {
  const paymentId = payment?.id || null
  const orderId = order?.id || payment?.order_id || null
  const subscriptionId = payment?.subscription_id || order?.subscription_id || null
  const amountPaise = Number(payment?.amount ?? order?.amount ?? 0)
  if (!amountPaise) return { ignored: 'no amount on event' }

  let existing = await findByPaymentOrOrder({ paymentId, orderId })
  if (!existing && subscriptionId) {
    existing = await findBySubscription(subscriptionId, { pendingOnly: true })
  }

  if (existing) {
    if (existing.status === 'captured') return { duplicate: true, donation: existing }
    if (existing.status === 'refunded') return { duplicate: true, donation: existing }
    if (existing.amount_paise !== amountPaise) {
      throw new Error(`Amount mismatch: expected ${existing.amount_paise}, got ${amountPaise}`)
    }
    const [updated] = await update('donations', `id=eq.${enc(existing.id)}`, {
      status: 'captured',
      payment_id: paymentId || existing.payment_id,
      subscription_id: subscriptionId || existing.subscription_id,
      method: payment?.method || existing.method,
      captured_at: new Date().toISOString(),
      impact_label: impactLabel(existing.amount_paise, existing.frequency),
    })
    return { donation: updated || existing }
  }

  // No local row (a subscription renewal, or the browser closed before checkout
  // returned). Recover everything we can from the previous charge and the notes.
  const anchor = subscriptionId ? await findBySubscription(subscriptionId) : null
  const notes = {
    ...(anchor
      ? {
          donor_name: anchor.donor_name,
          donor_email: anchor.donor_email,
          frequency: anchor.frequency,
          consent_public: anchor.consent_public ? 'true' : 'false',
          is_anonymous: anchor.is_anonymous ? 'true' : 'false',
        }
      : {}),
    ...(payment?.notes || order?.notes || {}),
  }

  const frequency = notes.frequency === 'monthly' ? 'monthly' : 'one-time'
  const consent = String(notes.consent_public) === 'true'
  const anonymous = String(notes.is_anonymous) === 'true'
  const donorName = notes.donor_name || 'A kind donor'
  const receiptRef =
    subscriptionId && anchor ? newReceiptRef() : notes.receipt_ref || newReceiptRef()

  const row = {
    receipt_ref: receiptRef,
    order_id: orderId,
    payment_id: paymentId,
    subscription_id: subscriptionId,
    amount_paise: amountPaise,
    frequency,
    status: 'captured',
    method: payment?.method || null,
    donor_name: donorName,
    donor_email: notes.donor_email || payment?.email || null,
    display_name: consent && !anonymous ? donorName : null,
    is_anonymous: anonymous,
    consent_public: consent,
    consent_at: consent ? new Date().toISOString() : null,
    impact_label: impactLabel(amountPaise, frequency),
    captured_at: new Date().toISOString(),
  }

  const rows = await insert('donations', [row], { onConflict: 'payment_id' })
  return { inserted: Boolean(rows?.length), donation: rows?.[0] || null }
}

export async function failDonation({ payment, order }) {
  const existing = await findByPaymentOrOrder({
    paymentId: payment?.id || null,
    orderId: order?.id || payment?.order_id || null,
  })
  if (!existing || existing.status === 'captured' || existing.status === 'refunded') {
    return { ignored: true }
  }
  await update('donations', `id=eq.${enc(existing.id)}`, { status: 'failed' })
  return { failed: existing.receipt_ref }
}

export async function refundDonation({ refund }) {
  if (!refund?.payment_id) return { ignored: 'refund without payment id' }
  const rows = await select('donations', `payment_id=eq.${enc(refund.payment_id)}&select=*&limit=1`)
  if (!rows?.length) return { ignored: 'no matching donation' }
  const [updated] = await update('donations', `id=eq.${enc(rows[0].id)}`, {
    status: 'refunded',
    refunded_at: new Date().toISOString(),
  })
  return { refunded: updated?.receipt_ref }
}

export async function processWebhookEvent(event) {
  const type = event?.event
  const payload = event?.payload || {}
  switch (type) {
    case 'payment.captured':
    case 'order.paid':
    case 'subscription.charged':
      return captureDonation({ payment: payload.payment?.entity, order: payload.order?.entity })
    case 'payment.failed':
      return failDonation({ payment: payload.payment?.entity, order: payload.order?.entity })
    case 'refund.processed':
    case 'refund.created':
      return refundDonation({ refund: payload.refund?.entity })
    default:
      return { ignored: type }
  }
}
