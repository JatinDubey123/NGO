import { guard, json, readJson, requireMethod, rateLimit, HttpError } from './_lib/http.js'
import { validateDonation } from './_lib/validate.js'
import { assertEnv, isDemoMode, monthlyEnabled } from './_lib/env.js'
import { insert } from './_lib/supabase.js'
import { createOrder, createSubscription } from './_lib/razorpay.js'
import { monthlyPlan } from './_lib/monthly.js'
import { newReceiptRef } from './_lib/format.js'

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  rateLimit(req, 'checkout', 12)
  assertEnv([
    'RAZORPAY_KEY_ID',
    'RAZORPAY_KEY_SECRET',
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
  ])

  const input = validateDonation(await readJson(req))
  const receiptRef = newReceiptRef()

  const notes = {
    receipt_ref: receiptRef,
    donor_name: input.name,
    donor_email: input.email,
    frequency: input.frequency,
    consent_public: input.consentPublic ? 'true' : 'false',
    is_anonymous: input.isAnonymous ? 'true' : 'false',
    source: 'website',
  }

  let amountPaise = input.amountPaise
  let orderId = null
  let subscriptionId = null

  if (input.frequency === 'monthly') {
    if (!monthlyEnabled()) {
      throw new HttpError(503, 'Monthly giving is not switched on yet. Please choose one-time for now.')
    }

    // A subscription charges the plan, so the plan decides the amount. Anything
    // typed on the page is ignored on purpose.
    const plan = await monthlyPlan()
    if (!plan) {
      throw new HttpError(503, 'Monthly giving is not available right now. Please choose one-time.')
    }

    amountPaise = plan.amountPaise
    const subscription = await createSubscription({
      planId: plan.id,
      totalCount: 24,
      notes,
      email: input.email,
      phone: input.phone,
    })
    subscriptionId = subscription.id
  } else {
    const order = await createOrder({
      amountPaise,
      receipt: receiptRef,
      notes,
    })
    orderId = order.id
  }

  // The row exists before checkout opens, so a closed tab or a dropped webhook
  // still leaves something to reconcile against.
  const rows = await insert('donations', [
    {
      receipt_ref: receiptRef,
      order_id: orderId,
      subscription_id: subscriptionId,
      amount_paise: amountPaise,
      frequency: input.frequency,
      status: 'created',
      donor_name: input.name,
      donor_email: input.email,
      display_name: input.displayName,
      is_anonymous: input.isAnonymous,
      consent_public: input.consentPublic,
      consent_at: input.consentPublic ? new Date().toISOString() : null,
    },
  ])

  json(res, 201, {
    donationId: rows?.[0]?.id ?? null,
    receiptRef,
    mode: input.frequency === 'monthly' ? 'subscription' : 'order',
    orderId,
    subscriptionId,
    amountPaise,
    keyId: process.env.RAZORPAY_KEY_ID,
    demoMode: isDemoMode(),
  })
})
