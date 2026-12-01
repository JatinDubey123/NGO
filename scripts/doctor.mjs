import crypto from 'node:crypto'

const results = []
function record(state, label, detail = '') {
  results.push({ state, label, detail })
}

function present(name) {
  const value = process.env[name]
  return Boolean(value && value.trim())
}

async function get(url, headers) {
  return fetch(url, { headers, signal: AbortSignal.timeout(9000) })
}

const required = [
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'ADMIN_TOKEN',
]

const major = Number(process.versions.node.split('.')[0])
record(major >= 22 ? 'ok' : 'warn', 'Node ' + process.versions.node, 'the doctor script needs Node 22 or newer')

const missing = required.filter((name) => !present(name))
record(missing.length ? 'fail' : 'ok', 'Environment variables', missing.length ? 'missing: ' + missing.join(', ') : 'all present')

const keyId = process.env.RAZORPAY_KEY_ID || ''
if (keyId) {
  const test = keyId.startsWith('rzp_test_')
  record(test ? 'ok' : 'warn', 'Razorpay key mode', test ? 'test mode, no real money moves' : 'LIVE keys, real money will move')
}

const token = process.env.ADMIN_TOKEN || ''
if (token) {
  record(token.length >= 24 ? 'ok' : 'warn', 'Admin token length', token.length >= 24 ? 'strong enough' : 'use 32+ characters, for example: openssl rand -hex 32')
}

if (process.env.RAZORPAY_WEBHOOK_SECRET) {
  const probe = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update('probe').digest('hex')
  record(probe.length === 64 ? 'ok' : 'fail', 'Webhook signing', 'the secret can sign payloads')
}

if (present('RAZORPAY_KEY_ID') && present('RAZORPAY_KEY_SECRET')) {
  try {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
    const response = await get('https://api.razorpay.com/v1/orders?count=1', { Authorization: `Basic ${auth}` })
    if (response.ok) {
      record('ok', 'Razorpay keys accepted', 'the pair is valid')
    } else if (response.status === 401 || response.status === 403) {
      record('fail', 'Razorpay keys rejected', 'key id and secret do not match, or belong to different modes')
    } else {
      record('warn', 'Razorpay responded ' + response.status, 'try again in a moment')
    }
  } catch (error) {
    record('warn', 'Could not reach Razorpay', error.message)
  }
}

if (present('SUPABASE_URL') && present('SUPABASE_SERVICE_ROLE_KEY')) {
  const base = String(process.env.SUPABASE_URL).replace(/\/+$/, '')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  try {
    const response = await get(`${base}/rest/v1/donations?select=id&limit=1`, { apikey: key, Authorization: `Bearer ${key}` })
    if (response.ok) {
      record('ok', 'Supabase donations table', 'reachable with the service role key')
    } else if (response.status === 404) {
      record('fail', 'Supabase table missing', 'run supabase/schema.sql in the SQL editor')
    } else if (response.status === 401 || response.status === 403) {
      record('fail', 'Supabase key rejected', 'copy the service_role key, not the anon key')
    } else {
      record('warn', 'Supabase responded ' + response.status, await response.text())
    }
  } catch (error) {
    record('fail', 'Could not reach Supabase', error.message)
  }
}

if (present('RAZORPAY_PLAN_ID_MONTHLY')) {
  try {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
    const response = await get(
      `https://api.razorpay.com/v1/plans/${encodeURIComponent(process.env.RAZORPAY_PLAN_ID_MONTHLY)}`,
      { Authorization: `Basic ${auth}` },
    )
    if (response.ok) {
      const plan = await response.json()
      record('ok', 'Monthly plan', `charges ${plan.amount / 100} INR every ${plan.period || 'month'}`)
    } else {
      record('fail', 'Monthly plan not found', 'check RAZORPAY_PLAN_ID_MONTHLY, or leave it blank to hide monthly giving')
    }
  } catch (error) {
    record('warn', 'Could not read the monthly plan', error.message)
  }
} else {
  record('ok', 'Monthly giving', 'switched off on purpose, the tab stays hidden')
}

const labels = { ok: '  ok  ', warn: ' warn ', fail: ' FAIL ' }
console.log('')
console.log('Jivan Aahar setup check')
console.log('-----------------------')
for (const item of results) {
  console.log(`${labels[item.state]}  ${item.label}${item.detail ? '  (' + item.detail + ')' : ''}`)
}

const failures = results.filter((item) => item.state === 'fail').length
const warnings = results.filter((item) => item.state === 'warn').length
console.log('')
console.log(failures ? `${failures} problem(s) to fix before a payment will work.` : 'Ready. Open /api/health after deploying to confirm the same on Vercel.')
if (warnings) console.log(`${warnings} warning(s), worth a look but not blocking.`)
process.exitCode = failures ? 1 : 0
