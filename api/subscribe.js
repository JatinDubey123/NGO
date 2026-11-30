import { guard, json, readJson, requireMethod, rateLimit, HttpError } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { insert } from './_lib/supabase.js'
import { cleanName, isEmail, normalizeEmail } from './_lib/validate.js'

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  rateLimit(req, 'subscribe', 8)
  assertEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])

  const body = await readJson(req)
  const email = normalizeEmail(body.email)
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.')

  const source = cleanName(body.source || 'footer').toLowerCase().slice(0, 30) || 'footer'
  await insert(
    'subscribers',
    [{ email, source, confirmed: false }],
    { onConflict: 'email' },
  )

  // Always the same answer: never reveal whether an address is already on the list.
  json(res, 201, { ok: true })
})
