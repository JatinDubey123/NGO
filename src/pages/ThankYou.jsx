import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { api, formatINR } from '../lib/api'
import { Button, Container, Icon, Reveal, Section } from '../components/ui'

export default function ThankYou() {
  const [params] = useSearchParams()
  const location = useLocation()
  const reference = params.get('ref')
  const [receipt, setReceipt] = useState(location.state || null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (receipt || !reference) return
    let alive = true
    api(`/api/receipt?ref=${encodeURIComponent(reference)}`)
      .then((next) => {
        if (alive) setReceipt(next)
      })
      .catch((problem) => {
        if (alive) setError(problem.message)
      })
    return () => {
      alive = false
    }
  }, [reference, receipt])

  return (
    <Section tone="paper" className="min-h-[70vh]">
      <Container className="max-w-2xl">
        <Reveal className="rounded-4xl border border-ink/10 bg-paper-2/40 p-6 sm:p-10">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-forest-700 text-paper">
            <Icon name="check" className="h-6 w-6" strokeWidth={2} />
          </span>

          <h1 className="font-display mt-6 text-h2 font-semibold text-ink">
            {receipt ? `Thank you, ${receipt.name}.` : 'Thank you.'}
          </h1>

          <p className="text-lead mt-4 text-ink-soft">
            {receipt
              ? `Your ${receipt.frequency === 'monthly' ? 'monthly' : 'one-time'} gift of ${formatINR(
                  receipt.amountPaise,
                )} is recorded. A receipt is on its way to your inbox.`
              : 'We are confirming your payment with the gateway. This page updates by itself.'}
          </p>

          {receipt ? (
            <dl className="mt-8 grid gap-4 rounded-3xl bg-paper p-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-mute">Receipt reference</dt>
                <dd className="font-mono text-ink">{receipt.ref}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-mute">Amount</dt>
                <dd className="font-semibold text-ink">{formatINR(receipt.amountPaise)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-mute">Impact</dt>
                <dd className="text-ink">{receipt.impact || 'Meals on the ground'}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-ink-mute">On the wall</dt>
                <dd className="text-ink">
                  {receipt.consentPublic ? 'Yes, with your consent' : 'No, kept private'}
                </dd>
              </div>
            </dl>
          ) : null}

          {error ? (
            <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {error} If money left your account, write to us with the reference and we will fix it.
            </p>
          ) : null}

          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/get-involved#thank-you-wall" variant="solid" icon="arrow-right">
              See the thank-you wall
            </Button>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-forest-700 hover:text-forest-900"
            >
              Back to home
            </Link>
          </div>

          <p className="mt-8 text-xs text-ink-mute">
            Demo environment: payments run in Razorpay test mode and no real money moves.
          </p>
        </Reveal>
      </Container>
    </Section>
  )
}
