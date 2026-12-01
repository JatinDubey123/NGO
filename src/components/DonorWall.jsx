import { useEffect, useState } from 'react'
import { api, formatINR } from '../lib/api'
import { Container, Eyebrow, Icon, Reveal, Section } from './ui'

const MEAL_COST_PAISE = 10_000
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function timeAgo(value) {
  if (!value) return ''
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours < 24) return relative.format(-hours, 'hour')
  const days = Math.round(hours / 24)
  if (days < 30) return relative.format(-days, 'day')
  return relative.format(-Math.round(days / 30), 'month')
}

function initials(name) {
  return String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function Skeleton() {
  return (
    <li className="animate-pulse rounded-3xl border border-ink/10 bg-paper p-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-full bg-paper-2" />
        <div className="h-3 w-24 rounded-full bg-paper-2" />
      </div>
      <div className="mt-5 h-5 w-20 rounded-full bg-paper-2" />
      <div className="mt-2 h-3 w-32 rounded-full bg-paper-2" />
    </li>
  )
}

export default function DonorWall({ id = 'thank-you-wall' }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    api('/api/donors')
      .then((next) => {
        if (alive) setData(next)
      })
      .catch((problem) => {
        if (alive) setError(problem.message)
      })
    return () => {
      alive = false
    }
  }, [])

  const donors = data?.donors || []
  const stats = data?.stats
  const meals = stats ? Math.floor(stats.totalPaise / MEAL_COST_PAISE) : 0

  return (
    <Section id={id} tone="paper2">
      <Container>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal className="max-w-2xl">
            <Eyebrow>Thank you wall</Eyebrow>
            <h2 className="font-display mt-5 text-h2 font-semibold text-ink">
              The people behind the plates
            </h2>
            <p className="text-lead mt-4 text-ink-soft">
              Every name here chose to be shown. Amounts are published only with the donor's
              consent, and anyone can ask us to take theirs down.
            </p>
          </Reveal>

          {stats && stats.donorCount > 0 ? (
            <Reveal className="flex gap-8">
              <div>
                <p className="font-display text-3xl font-semibold text-forest-800">
                  {stats.donorCount.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs font-semibold tracking-[0.16em] text-ink-mute uppercase">
                  Donors
                </p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-forest-800">
                  {meals.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 text-xs font-semibold tracking-[0.16em] text-ink-mute uppercase">
                  Meals funded
                </p>
              </div>
            </Reveal>
          ) : null}
        </div>

        {error ? (
          <p className="mt-10 rounded-2xl border border-ink/10 bg-paper px-4 py-3 text-sm text-ink-soft">
            The wall could not load right now. Your gift is still recorded, so please refresh in a
            moment.
          </p>
        ) : null}

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {!data && !error
            ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} />)
            : donors.map((donor) => (
                <li
                  key={donor.id}
                  className="rounded-3xl border border-ink/10 bg-paper p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-ink/5"
                >
                  <div className="flex items-start gap-3">
                    <span className="font-display grid h-11 w-11 shrink-0 place-items-center rounded-full bg-forest-100 text-base font-semibold text-forest-800">
                      {donor.anonymous ? <Icon name="heart" className="h-4 w-4" /> : initials(donor.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display truncate text-base font-semibold text-ink">
                        {donor.name}
                      </p>
                      <p className="text-xs text-ink-mute">{timeAgo(donor.at)}</p>
                    </div>
                  </div>
                  <p className="font-display mt-4 text-xl font-semibold text-forest-800">
                    {formatINR(donor.amountPaise)}
                    {donor.frequency === 'monthly' ? (
                      <span className="text-sm font-medium text-ink-mute"> / month</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-ink-soft">{donor.impact || 'A gift towards meals'}</p>
                </li>
              ))}
        </ul>

        {data && donors.length === 0 ? (
          <p className="mt-10 rounded-3xl border border-dashed border-ink/15 bg-paper px-6 py-10 text-center text-ink-soft">
            No public gifts yet. Yours could be the first name here.
          </p>
        ) : null}
      </Container>
    </Section>
  )
}
