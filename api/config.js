import { guard, json, requireMethod } from './_lib/http.js'
import { isDemoMode, monthlyEnabled } from './_lib/env.js'
import { monthlyPlan } from './_lib/monthly.js'

export default guard(async (req, res) => {
  requireMethod(req, 'GET')

  // The monthly tab only appears when the plan can actually be read, because
  // the plan amount is what the donor will be charged, not the amount typed on
  // the page. No plan, no tab.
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
})
