import { guard, json, readJson, HttpError } from '../_lib/http.js'
import { requireAdmin } from '../_lib/admin-auth.js'
import { enc, select, update } from '../_lib/supabase.js'

const STATUSES = ['created', 'captured', 'failed', 'refunded']

function sanitizeSearch(value) {
  return String(value || '')
    .replace(/[(),*%]/g, ' ')
    .trim()
    .slice(0, 60)
}

export default guard(async (req, res) => {
  requireAdmin(req)

  if (req.method === 'GET') {
    const url = new URL(req.url, 'http://internal')
    const status = url.searchParams.get('status') || ''
    const search = sanitizeSearch(url.searchParams.get('q'))
    const limit = Math.min(200, Math.max(10, Number(url.searchParams.get('limit')) || 100))

    const params = ['select=*', 'order=created_at.desc', `limit=${limit}`]
    if (STATUSES.includes(status)) params.push(`status=eq.${status}`)
    if (search) {
      params.push(
        `or=(donor_name.ilike.*${enc(search)}*,donor_email.ilike.*${enc(search)}*,receipt_ref.ilike.*${enc(search)}*)`,
      )
    }

    const [rows, captured, refunded] = await Promise.all([
      select('donations', params.join('&')),
      select('donations', 'select=amount_paise,frequency&status=eq.captured'),
      select('donations', 'select=id&status=eq.refunded'),
    ])

    const totalPaise = (captured || []).reduce((sum, row) => sum + Number(row.amount_paise || 0), 0)
    const monthlyPaise = (captured || [])
      .filter((row) => row.frequency === 'monthly')
      .reduce((sum, row) => sum + Number(row.amount_paise || 0), 0)

    return json(res, 200, {
      donations: rows || [],
      summary: {
        captured: captured?.length || 0,
        refunded: refunded?.length || 0,
        totalPaise,
        monthlyPaise,
      },
    })
  }

  if (req.method === 'PATCH') {
    const body = await readJson(req)
    const id = String(body.id || '')
    if (!id) throw new HttpError(400, 'Missing donation id.')
    if (typeof body.hidden !== 'boolean') throw new HttpError(400, 'hidden must be true or false.')
    const [row] = await update('donations', `id=eq.${enc(id)}`, { hidden: body.hidden })
    if (!row) throw new HttpError(404, 'Donation not found.')
    return json(res, 200, { donation: row })
  }

  throw new HttpError(405, 'Use GET or PATCH for this endpoint.')
})
