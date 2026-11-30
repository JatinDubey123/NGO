import { guard, json, rawBody, requireMethod } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { verifyWebhookSignature } from './_lib/razorpay.js'
import { enc, insert, update } from './_lib/supabase.js'
import { processWebhookEvent } from './_lib/webhook-core.js'

// Razorpay signs the exact bytes it sent, so this function must see the raw
// request body instead of a parsed object.
export const config = { api: { bodyParser: false } }

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  assertEnv(['RAZORPAY_WEBHOOK_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])

  const raw = await rawBody(req)
  const signature = String(req.headers['x-razorpay-signature'] || '')
  if (!verifyWebhookSignature(raw, signature)) {
    return json(res, 400, { error: 'Invalid webhook signature.' })
  }

  let event
  try {
    event = JSON.parse(raw)
  } catch {
    return json(res, 400, { error: 'Invalid JSON payload.' })
  }

  const type = event?.event || 'unknown'
  const entity =
    event?.payload?.payment?.entity ||
    event?.payload?.refund?.entity ||
    event?.payload?.order?.entity ||
    {}
  const eventId = event?.event_id || `${type}:${entity.id || event?.created_at || Date.now()}`

  // Store first, process second: a failed handler still leaves evidence.
  const recorded = await insert(
    'webhook_events',
    [{ event_id: eventId, event_type: type, payload: event, signature, verified: true }],
    { onConflict: 'event_id' },
  )
  if (!recorded?.length) {
    return json(res, 200, { ok: true, duplicate: true })
  }

  try {
    const result = await processWebhookEvent(event)
    await update('webhook_events', `event_id=eq.${enc(eventId)}`, {
      processed: true,
      processed_at: new Date().toISOString(),
    })
    json(res, 200, { ok: true, result })
  } catch (error) {
    await update('webhook_events', `event_id=eq.${enc(eventId)}`, {
      error: String(error.message || error),
    })
    // 500 tells Razorpay to retry; the stored payload is replayable either way.
    json(res, 500, { error: 'Webhook processing failed.' })
  }
})
