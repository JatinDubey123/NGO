import { useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { giftEquivalences, givingAmounts } from '../data/content'
import { api, formatINR, loadCheckoutScript } from '../lib/api'
import { Icon } from './ui'

const FREQUENCIES = [
  { id: 'one-time', label: 'One-time' },
  { id: 'monthly', label: 'Monthly' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export default function DonationWidget() {
  const id = useId()
  const navigate = useNavigate()

  const [config, setConfig] = useState({
    demoMode: true,
    monthlyEnabled: false,
    monthlyAmountPaise: null,
  })
  const [stage, setStage] = useState('amount')
  const [frequency, setFrequency] = useState('one-time')
  const [amount, setAmount] = useState(1000)
  const [custom, setCustom] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [anonymous, setAnonymous] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    api('/api/config')
      .then((next) => {
        if (alive) setConfig({ demoMode: true, monthlyEnabled: false, ...next })
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  const monthlyRupees = config.monthlyAmountPaise
    ? Math.round(config.monthlyAmountPaise / 100)
    : null
  const monthlyFixed = frequency === 'monthly' && Boolean(monthlyRupees)
  const isCustom = !monthlyFixed && amount === 'custom'
  const effective = monthlyFixed
    ? monthlyRupees
    : isCustom
      ? Number(custom || 0)
      : amount
  const equivalent = giftEquivalences[effective]
  const monthlyOff = frequency === 'monthly' && !config.monthlyEnabled

  const selectAmount = (value) => {
    setAmount(value)
    setError('')
    if (value !== 'custom') setCustom('')
  }

  const goToDetails = () => {
    if (!effective || effective < 100) {
      setError('Please enter an amount of ₹100 or more.')
      return
    }
    if (monthlyOff) {
      setError('Monthly giving is being switched on. Please choose one-time for now.')
      return
    }
    setError('')
    setStage('details')
  }

  async function openCheckout(session) {
    const Razorpay = await loadCheckoutScript()
    const options = {
      key: session.keyId,
      name: 'Jivan Aahar Foundation',
      description: frequency === 'monthly' ? 'Monthly meal support' : 'One-time meal support',
      prefill: { name: name.trim(), email: email.trim(), contact: phone.trim() },
      notes: { receipt_ref: session.receiptRef },
      theme: { color: '#191610' },
      modal: {
        ondismiss: () => {
          setBusy(false)
          setStage('details')
        },
      },
      handler: (response) => {
        void finalise(session, response)
      },
    }

    if (session.orderId) {
      options.order_id = session.orderId
      options.amount = session.amountPaise
      options.currency = 'INR'
    }
    if (session.subscriptionId) options.subscription_id = session.subscriptionId

    const checkout = new Razorpay(options)
    checkout.on('payment.failed', (response) => {
      setBusy(false)
      setStage('details')
      setError(
        response?.error?.description || 'That payment did not go through. You can try again.',
      )
    })
    checkout.open()
  }

  async function finalise(session, response) {
    setStage('paying')
    try {
      const receipt = await api('/api/verify', {
        method: 'POST',
        body: { donationId: session.donationId, ...response },
      })
      navigate(`/thank-you?ref=${encodeURIComponent(receipt.receiptRef)}`, { state: receipt })
    } catch (problem) {
      setBusy(false)
      setStage('details')
      setError(
        `${problem.message} If money left your account, keep this reference: ${session.receiptRef}`,
      )
    }
  }

  async function pay() {
    if (name.trim().length < 2) {
      setError('Please tell us the name we should thank.')
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Please enter a valid email address for your receipt.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const session = await api('/api/checkout', {
        method: 'POST',
        body: {
          amount: effective,
          frequency,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          consentPublic: consent,
          isAnonymous: anonymous,
        },
      })
      await openCheckout(session)
    } catch (problem) {
      setBusy(false)
      setError(problem.message)
    }
  }

  const onSubmit = (event) => {
    event.preventDefault()
    if (stage === 'amount') goToDetails()
    else if (stage === 'details') void pay()
  }

  const label = frequency === 'monthly' ? 'monthly gift' : 'gift'

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-4xl border border-ink/10 bg-paper p-6 shadow-xl shadow-ink/5 sm:p-8"
    >
      {stage === 'amount' ? (
        <>
          <fieldset>
            <legend className="text-[0.72rem] font-semibold tracking-[0.2em] text-forest-600 uppercase">
              How often
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-full bg-paper-2 p-1">
              {FREQUENCIES.map((item) => {
                const disabled = item.id === 'monthly' && !config.monthlyEnabled
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setFrequency(item.id)
                      setError('')
                    }}
                    aria-pressed={frequency === item.id}
                    className={`rounded-full px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      frequency === item.id
                        ? 'bg-forest-700 text-paper shadow-sm'
                        : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
            {!config.monthlyEnabled ? (
              <p className="mt-2 text-xs text-ink-mute">Monthly giving is being switched on.</p>
            ) : null}
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-[0.72rem] font-semibold tracking-[0.2em] text-forest-600 uppercase">
              Choose an amount
            </legend>
            {monthlyFixed ? (
              <div className="mt-3 rounded-2xl border border-forest-700/20 bg-forest-50 px-4 py-5">
                <p className="font-display text-2xl font-semibold text-forest-900">
                  {formatINR(monthlyRupees * 100)}
                </p>
                <p className="mt-1 text-sm text-ink-soft">
                  Every month. The plan fixes this amount, so every monthly donor gives the same.
                </p>
              </div>
            ) : (
              <>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {givingAmounts.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => selectAmount(value)}
                  aria-pressed={amount === value}
                  className={`rounded-2xl border px-3 py-4 font-display text-lg font-semibold transition ${
                    amount === value
                      ? 'border-forest-700 bg-forest-700 text-paper'
                      : 'border-ink/15 bg-paper text-ink hover:border-forest-600/50'
                  }`}
                >
                  {formatINR(value * 100)}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => selectAmount('custom')}
              className={`mt-3 w-full rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                isCustom
                  ? 'border-forest-700 bg-forest-50 text-forest-800'
                  : 'border-ink/15 text-ink-soft hover:border-forest-600/50'
              }`}
            >
              Enter a custom amount
            </button>

            {isCustom ? (
              <div className="mt-3">
                <label
                  htmlFor={`${id}-custom`}
                  className="mb-1.5 block text-sm font-medium text-ink-soft"
                >
                  Custom amount (₹)
                </label>
                <input
                  id={`${id}-custom`}
                  type="number"
                  min="100"
                  inputMode="numeric"
                  value={custom}
                  onChange={(event) => {
                    setCustom(event.target.value)
                    setError('')
                  }}
                  placeholder="2500"
                  className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-lg font-semibold outline-none focus:border-forest-600"
                />
              </div>
            ) : null}
              </>
            )}
          </fieldset>

          <div className="mt-8 rounded-3xl bg-forest-900 p-6 text-paper">
            <p className="text-sm text-paper/70">
              {frequency === 'monthly' ? 'Your monthly gift of' : 'Your gift of'}
            </p>
            <p className="font-display mt-1 text-3xl font-semibold">
              {effective ? formatINR(effective * 100) : '-'}
            </p>
            <p className="mt-2 text-sm text-marigold-300">
              {equivalent ? `That is ${equivalent}.` : 'Every amount helps. Thank you.'}
            </p>
          </div>

          {error ? (
            <p role="alert" className="mt-4 text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-marigold-400 px-7 py-4 text-base font-semibold text-ink transition duration-300 hover:-translate-y-0.5 hover:bg-marigold-300"
          >
            Continue
            <Icon
              name="arrow-right"
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
            />
          </button>
        </>
      ) : null}

      {stage !== 'amount' ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setStage('amount')
                setBusy(false)
                setError('')
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-forest-700 hover:text-forest-900"
              disabled={stage === 'paying'}
            >
              <Icon name="chevron-left" className="h-4 w-4" />
              Change amount
            </button>
            <span className="text-sm text-ink-mute">
              {formatINR(effective * 100)} · {label}
            </span>
          </div>

          <h3 className="font-display mt-6 text-xl font-semibold text-ink">
            Who should we thank?
          </h3>

          <div className="mt-4 grid gap-4">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-soft">Full name</span>
              <input
                id={`${id}-name`}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setError('')
                }}
                autoComplete="name"
                className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-ink outline-none focus:border-forest-600"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-soft">
                Email for your receipt
              </span>
              <input
                id={`${id}-email`}
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                }}
                autoComplete="email"
                className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-ink outline-none focus:border-forest-600"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-soft">
                Phone (optional)
              </span>
              <input
                id={`${id}-phone`}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="tel"
                inputMode="tel"
                className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-ink outline-none focus:border-forest-600"
              />
            </label>
          </div>

          <label className="mt-6 flex items-start gap-3 rounded-3xl border border-ink/10 bg-paper-2/50 p-4">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => {
                setConsent(event.target.checked)
                if (!event.target.checked) setAnonymous(false)
              }}
              className="mt-0.5 h-4 w-4 accent-forest-700"
            />
            <span>
              <span className="block text-sm font-semibold text-ink">
                Show my name and amount on the thank-you wall
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-ink-mute">
                Optional. We will display your name and the amount you gave, and you can ask us to
                remove it at any time. Leave this off and your gift stays private.
              </span>
            </span>
          </label>

          {consent ? (
            <label className="mt-3 flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper px-4 py-3">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(event) => setAnonymous(event.target.checked)}
                className="h-4 w-4 accent-forest-700"
              />
              <span className="text-sm text-ink-soft">
                Show me as “A kind donor” instead of my name
              </span>
            </label>
          ) : (
            <p className="mt-3 text-xs text-ink-mute">
              Your name will not appear anywhere on the site.
            </p>
          )}

          {error ? (
            <p role="alert" className="mt-4 text-sm font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="group mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-marigold-400 px-7 py-4 text-base font-semibold text-ink transition duration-300 hover:-translate-y-0.5 hover:bg-marigold-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? 'Opening secure checkout…'
              : frequency === 'monthly'
                ? `Start ${formatINR(effective * 100)} monthly gift`
                : `Give ${formatINR(effective * 100)} securely`}
            <Icon name="arrow-right" className="h-4 w-4" />
          </button>

          <p className="mt-4 text-center text-xs text-ink-mute">
            {config.demoMode
              ? 'Test mode: no real money moves. Card 4111 1111 1111 1111, or UPI success@razorpay.'
              : 'Payments are processed by Razorpay. We never see your card details.'}
          </p>
        </>
      ) : null}
    </form>
  )
}
