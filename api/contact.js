import { guard, json, readJson, requireMethod, rateLimit, HttpError } from './_lib/http.js'
import { assertEnv } from './_lib/env.js'
import { insert } from './_lib/supabase.js'
import { sendMail } from './_lib/mail.js'
import { cleanName, isEmail, normalizeEmail } from './_lib/validate.js'

const SUBJECTS = new Set([
  'General inquiry',
  'Partnership',
  'Volunteering',
  'Start a fundraiser',
  'Donation help',
  'Media inquiry',
])

export default guard(async (req, res) => {
  requireMethod(req, 'POST')
  rateLimit(req, 'contact', 5)
  assertEnv(['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'])

  const body = await readJson(req)
  const firstName = cleanName(body.firstName).slice(0, 60)
  const lastName = cleanName(body.lastName).slice(0, 60)
  const email = normalizeEmail(body.email)
  const phone = String(body.phone || '').replace(/[^0-9+ ]/g, '').slice(0, 20)
  const subject = String(body.subject || '').trim()
  const message = String(body.message || '').trim().slice(0, 4000)

  if (!firstName) throw new HttpError(400, 'Please share your first name.')
  if (!lastName) throw new HttpError(400, 'Please share your last name.')
  if (!isEmail(email)) throw new HttpError(400, 'Please enter a valid email address.')
  if (!SUBJECTS.has(subject)) throw new HttpError(400, 'Please choose a subject.')
  if (message.length < 10) throw new HttpError(400, 'A few more words would help us reply well.')

  const rows = await insert('contact_messages', [
    { first_name: firstName, last_name: lastName, email, phone, subject, message },
  ])

  try {
    const team = process.env.NOTIFY_EMAIL
    if (team) {
      await sendMail({
        to: team,
        subject: `New site message - ${subject}`,
        text: [
          `${firstName} ${lastName} <${email}> ${phone}`,
          '',
          message,
        ].join('\n'),
      })
    }
  } catch (error) {
    console.error('[contact] notification failed', error)
  }

  json(res, 201, { ok: true, id: rows?.[0]?.id ?? null })
})
