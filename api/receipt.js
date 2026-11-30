import { guard, json, requireMethod, HttpError } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { enc, select } from './_lib/supabase.js'

export default guard(async (req, res) => {
  requireMethod(req, 'GET')
  assertEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])

  const ref = String(new URL(req.url, 'http://internal').searchParams.get('ref') || '').trim()
  if (!ref || ref.length > 48) throw new HttpError(400, 'Missing receipt reference.')

  const rows = await select(
    'donations',
    `receipt_ref=eq.${enc(ref)}&select=receipt_ref,amount_paise,frequency,status,captured_at,display_name,donor_name,is_anonymous,consent_public,impact_label&limit=1`,
  )
  const donation = rows?.[0]
  if (!donation) throw new HttpError(404, 'We could not find that receipt.')

  json(res, 200, {
    ref: donation.receipt_ref,
    amountPaise: donation.amount_paise,
    frequency: donation.frequency,
    status: donation.status,
    capturedAt: donation.captured_at,
    name: donation.is_anonymous ? 'A kind donor' : donation.display_name || donation.donor_name,
    consentPublic: donation.consent_public,
    impact: donation.impact_label,
  })
})
