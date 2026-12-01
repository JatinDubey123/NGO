import { guard, json, requireMethod } from './_lib/http.js'
import { isDemoMode, monthlyEnabled } from './_lib/env.js'
import { monthlyPlan } from './_lib/monthly.js'
import { select } from './_lib/supabase.js'

// A setup check you can open in a browser after deployment. It reports presence
// and reachability only, never a key or a secret.
export default guard(async (req, res) => {
  requireMethod(req, 'GET')

  // /api/config rewrites here with ?view=config, which keeps this deployment
  // inside the Hobby plan's serverless function limit.
  if (new URL(req.url, 'http://internal').searchParams.get('view') === 'config') {
    const plan = monthlyEnabled() ? await monthlyPlan() : null
    json(
      res,
      200,
      {
        demoMode: isDemoMode(),
        monthlyEnabled: Boolean(plan),
        monthlyAmountPaise: plan?.amountPaise ?? null,
        currency: 'INR',
        minAmountRupees: 100,
        mealCostRupees: 100,
      },
      { 'Cache-Control': 'public, s-maxage=300' },
    )
    return
  }

  const keys = {
    razorpayKeys: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    testMode: isDemoMode(),
    webhookSecret: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    adminToken: Boolean(process.env.ADMIN_TOKEN),
    email: Boolean(process.env.RESEND_API_KEY),
  }

  let database = false
  try {
    await select('donations', 'select=id&limit=1')
    database = true
  } catch (error) {
    console.error('[health] database:', error.message)
  }

  const plan = monthlyEnabled() ? await monthlyPlan() : null
  const ok = database && keys.razorpayKeys && keys.webhookSecret && keys.adminToken

  json(
    res,
    ok ? 200 : 503,
    {
      ok,
      database,
      checks: keys,
      monthly: {
        configured: monthlyEnabled(),
        usable: Boolean(plan),
        amountPaise: plan?.amountPaise ?? null,
      },
      site: process.env.SITE_URL || null,
    },
    { 'Cache-Control': 'no-store' },
  )
})
