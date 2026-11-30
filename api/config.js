import { guard, json, requireMethod } from './_lib/http.js'
import { isDemoMode, monthlyEnabled } from './_lib/env.js'

export default guard(async (req, res) => {
  requireMethod(req, 'GET')
  json(
    res,
    200,
    {
      demoMode: isDemoMode(),
      monthlyEnabled: monthlyEnabled(),
      currency: 'INR',
      minAmountRupees: 100,
      mealCostRupees: 100,
    },
    { 'Cache-Control': 'public, s-maxage=300' },
  )
})
