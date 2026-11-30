import { guard, json, readJson, requireMethod, HttpError } from '../_lib/http.js'
import { requireAdmin } from '../_lib/admin-auth.js'
import { enc, select, update } from '../_lib/supabase.js'
import { refundPayment } from '../_lib/razorpay.js'

export default guard(async (req, res) => {
  requireAdmin(req)
  requireMethod(req, 'POST')

  const body = await readJson(req)
  const id = String(body.id || '')
  if (!id) throw new HttpError(400, 'Missing donation id.')

  const rows = await select('donations', `id=eq.${enc(id)}&select=*&limit=1`)
  const donation = rows?.[0]
  if (!donation) throw new HttpError(404, 'Donation not found.')
  if (donation.status !== 'captured') {
    throw new HttpError(409, `Only captured payments can be refunded (this one is ${donation.status}).`)
  }
  if (!donation.payment_id) throw new HttpError(409, 'This donation has no gateway payment id.')

  const refund = await refundPayment(donation.payment_id, donation.amount_paise)

  const [updated] = await update('donations', `id=eq.${enc(donation.id)}`, {
    status: 'refunded',
    refunded_at: new Date().toISOString(),
  })

  json(res, 200, {
    ok: true,
    refundId: refund?.id || null,
    donation: updated || donation,
  })
})
