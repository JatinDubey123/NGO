import { guard, json, readJson, requireMethod, rateLimit, HttpError } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { enc, select, update } from './_lib/supabase.js'
import { capturePayment, fetchPayment, verifyPaymentSignature } from './_lib/razorpay.js'
import { receiptEmail, sendMail } from './_lib/mail.js'
import { impactLabel } from './_lib/format.js'

function publicDonation(donation) {
  return {
    ok: true,
    receiptRef: donation.receipt_ref,
    amountPaise: donation.amount_paise,
    frequency: donation.frequency,
    name: donation.is_anonymous ? 'A kind donor' : donation.display_name || donation.donor_name,
    consentPublic: donation.consent_public,
  }
}

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  rateLimit(req, 'verify', 30)
  assertEnv([
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
  ])

  const body = await readJson(req)
  const donationId = String(body.donationId || '')
  const paymentId = String(body.razorpay_payment_id || '')
  const orderId = body.razorpay_order_id ? String(body.razorpay_order_id) : null
  const subscriptionId = body.razorpay_subscription_id
    ? String(body.razorpay_subscription_id)
    : null
  const signature = String(body.razorpay_signature || '')

  if (!donationId || !paymentId || !signature || (!orderId && !subscriptionId)) {
    throw new HttpError(400, 'The payment details are incomplete.')
  }

  const rows = await select('donations', `id=eq.${enc(donationId)}&select=*&limit=1`)
  const donation = rows?.[0]
  if (!donation) throw new HttpError(404, 'We could not find that gift. Please contact us.')

  // Idempotent: a webhook may have captured this before the browser got back.
  if (donation.status === 'captured' || donation.status === 'refunded') {
    return json(res, 200, { ...publicDonation(donation), alreadyProcessed: true })
  }

  const parentId = orderId || subscriptionId
  if (!verifyPaymentSignature({ parentId, paymentId, signature })) {
    await update('donations', `id=eq.${enc(donation.id)}`, { status: 'failed' })
    throw new HttpError(400, 'That payment could not be verified.')
  }

  // Never trust the browser: ask Razorpay what actually happened.
  let payment = await fetchPayment(paymentId)
  if (payment.status === 'authorized') {
    await capturePayment(paymentId, donation.amount_paise)
    payment = await fetchPayment(paymentId)
  }
  if (payment.status !== 'captured') {
    throw new HttpError(402, `This payment is ${payment.status}. Please try again.`)
  }
  if (Number(payment.amount) !== donation.amount_paise) {
    throw new HttpError(409, 'The paid amount does not match this gift.')
  }
  if (orderId && payment.order_id && payment.order_id !== orderId) {
    throw new HttpError(409, 'That payment belongs to a different order.')
  }

  const [updated] = await update('donations', `id=eq.${enc(donation.id)}`, {
    status: 'captured',
    payment_id: paymentId,
    method: payment.method || null,
    captured_at: new Date().toISOString(),
    impact_label: impactLabel(donation.amount_paise, donation.frequency),
  })
  const final = updated || donation

  // Receipts are best-effort: a mail failure must never fail the payment.
  try {
    const content = receiptEmail({
      name: final.donor_name,
      amountPaise: final.amount_paise,
      frequency: final.frequency,
      receiptRef: final.receipt_ref,
      consentPublic: final.consent_public,
    })
    const sent = await sendMail({ to: final.donor_email, ...content })
    if (sent.ok) {
      await update('donations', `id=eq.${enc(final.id)}`, {
        receipt_sent_at: new Date().toISOString(),
      })
    }
  } catch (error) {
    console.error('[verify] receipt email failed', error)
  }

  json(res, 200, publicDonation(final))
})
