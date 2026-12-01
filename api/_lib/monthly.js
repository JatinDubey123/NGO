import { fetchPlan } from './razorpay.js'

const TTL_MS = 5 * 60 * 1000
let cached = null

// A subscription always charges the plan amount, never the amount typed on the
// page. Reading it from Razorpay keeps the receipt, the wall and the email in
// agreement with what the donor is actually charged.
export async function monthlyPlan() {
  const id = process.env.RAZORPAY_PLAN_ID_MONTHLY
  if (!id) return null

  const now = Date.now()
  if (cached && cached.id === id && now - cached.at < TTL_MS) return cached.plan

  try {
    const data = await fetchPlan(id)
    const amountPaise = Number(data?.amount)
    if (!Number.isFinite(amountPaise) || amountPaise < 100) return null
    const plan = { id, amountPaise, period: data?.period || 'monthly' }
    cached = { id, at: now, plan }
    return plan
  } catch (error) {
    // A plan that cannot be read is treated as not configured, so the UI hides
    // the monthly tab instead of charging an amount we cannot verify.
    console.error('[monthly] could not read the plan:', error.message)
    return null
  }
}
