export function assertEnv(names) {
  const missing = names.filter((name) => !process.env[name])
  if (missing.length === 0) return
  const error = new Error(`Server is not configured. Missing: ${missing.join(', ')}`)
  error.statusCode = 500
  error.configMissing = true
  throw error
}

export function isDemoMode() {
  return String(process.env.RAZORPAY_KEY_ID || '').startsWith('rzp_test_')
}

export function monthlyEnabled() {
  return Boolean(process.env.RAZORPAY_PLAN_ID_MONTHLY)
}

export function siteUrl() {
  return (process.env.SITE_URL || 'https://ngo-chi-wine.vercel.app').replace(/\/+$/, '')
}
