import { escapeHtml, formatINR } from './format.js'

export async function sendMail({ to, subject, html, text }) {
  const key = process.env.RESEND_API_KEY
  if (!key) {
    console.info('[mail] skipped, RESEND_API_KEY is not set', { to, subject })
    return { skipped: true }
  }
  if (!to) return { skipped: true }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM || 'Jivan Aahar Foundation <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
      text,
    }),
  })

  if (!response.ok) {
    console.error('[mail] resend rejected the message', response.status, await response.text())
    return { ok: false }
  }
  return { ok: true }
}

export function receiptEmail({ name, amountPaise, frequency, receiptRef, consentPublic }) {
  const amount = formatINR(amountPaise)
  const cadence = frequency === 'monthly' ? 'per month' : 'one-time'
  const subject = `Thank you - your gift of ${amount} (${receiptRef})`
  const consentLine = consentPublic
    ? 'You agreed to appear on our thank-you wall, and you can ask us to remove that at any time.'
    : 'Your name is not shown publicly anywhere.'

  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#191610">',
    '<p style="font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:#2f5c3f">Jivan Aahar Foundation</p>',
    '<h1 style="font-size:22px;margin:12px 0">Thank you, ' + escapeHtml(name) + '.</h1>',
    '<p>We have received your ' + cadence + ' gift of <strong>' + amount + '</strong>.</p>',
    '<p style="padding:16px;background:#f4efe6;border-radius:12px">Receipt reference: <strong>' + escapeHtml(receiptRef) + '</strong></p>',
    '<p>Your gift becomes meals on the ground. ' + consentLine + '</p>',
    '<p style="margin-top:24px;font-size:12px;color:#6b6459">Demo environment during the seminar build. No money was charged.</p>',
    '</div>',
  ].join('')

  const text = [
    `Thank you, ${name}.`,
    `Receipt reference: ${receiptRef}`,
    `Amount: ${amount} (${cadence})`,
    consentLine,
    'Demo environment during the seminar build. No money was charged.',
  ].join('\n')

  return { subject, html, text }
}
