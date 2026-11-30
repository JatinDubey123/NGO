import { guard, json, readJson, requireMethod, HttpError } from '../_lib/http.js'
import { requireAdmin } from '../_lib/admin-auth.js'
import { enc, select, update } from '../_lib/supabase.js'
import { processWebhookEvent } from '../_lib/webhook-core.js'

export default guard(async (req, res) => {
  requireAdmin(req)

  if (req.method === 'GET') {
    const rows = await select(
      'webhook_events',
      'select=id,event_id,event_type,verified,processed,processed_at,error,received_at&order=received_at.desc&limit=40',
    )
    return json(res, 200, { events: rows || [] })
  }

  requireMethod(req, 'POST')
  const body = await readJson(req)
  const id = String(body.id || '')
  if (!id) throw new HttpError(400, 'Missing event id.')

  const rows = await select('webhook_events', `id=eq.${enc(id)}&select=*&limit=1`)
  const event = rows?.[0]
  if (!event) throw new HttpError(404, 'Event not found.')

  try {
    const result = await processWebhookEvent(event.payload)
    await update('webhook_events', `id=eq.${enc(id)}`, {
      processed: true,
      processed_at: new Date().toISOString(),
      error: null,
    })
    return json(res, 200, { ok: true, result })
  } catch (error) {
    await update('webhook_events', `id=eq.${enc(id)}`, { error: String(error.message || error) })
    throw new HttpError(500, `Replay failed: ${error.message}`)
  }
})
