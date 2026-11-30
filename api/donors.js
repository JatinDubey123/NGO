import { guard, json, requireMethod } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { select } from './_lib/supabase.js'

export default guard(async (req, res) => {
  requireMethod(req, 'GET')
  assertEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])

  const url = new URL(req.url, 'http://internal')
  const requested = Number(url.searchParams.get('limit')) || 18
  const limit = Math.min(60, Math.max(6, requested))

  const [wall, statsRows] = await Promise.all([
    select('public_donor_wall', `select=*&order=captured_at.desc&limit=${limit}`),
    select('public_donation_stats', 'select=*&limit=1'),
  ])

  const stats = statsRows?.[0] || {
    donor_count: 0,
    total_paise: 0,
    monthly_paise: 0,
    last_30_days: 0,
  }

  json(
    res,
    200,
    {
      donors: (wall || []).map((row) => ({
        id: row.id,
        name: row.name,
        anonymous: row.is_anonymous,
        amountPaise: row.amount_paise,
        impact: row.impact_label,
        frequency: row.frequency,
        at: row.captured_at,
      })),
      stats: {
        donorCount: stats.donor_count,
        totalPaise: Number(stats.total_paise),
        monthlyPaise: Number(stats.monthly_paise),
        last30Days: stats.last_30_days,
      },
    },
    { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  )
})
