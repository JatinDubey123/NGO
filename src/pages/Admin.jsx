import { useEffect, useState } from 'react'
import { api, formatINR } from '../lib/api'
import { Container, Eyebrow, Section } from '../components/ui'

const STATUS_STYLE = {
  captured: 'bg-forest-100 text-forest-800',
  created: 'bg-marigold-100 text-marigold-700',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-ink/10 text-ink-soft',
}

const STATUSES = ['created', 'captured', 'failed', 'refunded']

function when(value) {
  if (!value) return '-'
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function StatusChip({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
        STATUS_STYLE[status] || 'bg-ink/10 text-ink-soft'
      }`}
    >
      {status}
    </span>
  )
}

export default function Admin() {
  const [checking, setChecking] = useState(true)
  const [authed, setAuthed] = useState(false)
  const [token, setToken] = useState('')
  const [loginError, setLoginError] = useState('')
  const [tab, setTab] = useState('donations')
  const [data, setData] = useState(null)
  const [events, setEvents] = useState([])
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 350)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    let alive = true
    api('/api/admin/donations')
      .then((next) => {
        if (!alive) return
        setData(next)
        setAuthed(true)
      })
      .catch(() => {
        if (alive) setAuthed(false)
      })
      .finally(() => {
        if (alive) setChecking(false)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!authed) return
    let alive = true
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (debounced) params.set('q', debounced)
    api(`/api/admin/donations?${params.toString()}`)
      .then((next) => {
        if (alive) setData(next)
      })
      .catch((problem) => {
        if (problem.status === 401) setAuthed(false)
      })
    return () => {
      alive = false
    }
  }, [authed, status, debounced])

  async function loadEvents() {
    try {
      const next = await api('/api/admin/events')
      setEvents(next.events || [])
    } catch (problem) {
      if (problem.status === 401) setAuthed(false)
      else setNotice(problem.message)
    }
  }

  async function login(event) {
    event.preventDefault()
    setLoginError('')
    setBusy('login')
    try {
      await api('/api/admin/login', { method: 'POST', body: { token } })
      setToken('')
      setAuthed(true)
      const next = await api('/api/admin/donations')
      setData(next)
    } catch (problem) {
      setLoginError(problem.message)
    } finally {
      setBusy('')
    }
  }

  async function logout() {
    try {
      await api('/api/admin/logout', { method: 'POST' })
    } finally {
      setAuthed(false)
      setData(null)
      setEvents([])
    }
  }

  async function refresh() {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (debounced) params.set('q', debounced)
    setData(await api(`/api/admin/donations?${params.toString()}`))
  }

  async function toggleHidden(row) {
    setBusy(row.id)
    setNotice('')
    try {
      await api('/api/admin/donations', { method: 'PATCH', body: { id: row.id, hidden: !row.hidden } })
      await refresh()
    } catch (problem) {
      setNotice(problem.message)
    } finally {
      setBusy('')
    }
  }

  async function refund(row) {
    const okay = window.confirm(
      `Refund ${formatINR(row.amount_paise)} to ${row.donor_name}? This calls the gateway and cannot be undone.`,
    )
    if (!okay) return
    setBusy(row.id)
    setNotice('')
    try {
      await api('/api/admin/refund', { method: 'POST', body: { id: row.id } })
      setNotice(`Refunded ${row.receipt_ref}.`)
      await refresh()
    } catch (problem) {
      setNotice(problem.message)
    } finally {
      setBusy('')
    }
  }

  async function replay(event) {
    setBusy(event.id)
    setNotice('')
    try {
      const result = await api('/api/admin/events', { method: 'POST', body: { id: event.id } })
      setNotice(`Replayed ${event.event_type}: ${JSON.stringify(result.result)}`)
      await loadEvents()
    } catch (problem) {
      setNotice(problem.message)
      await loadEvents()
    } finally {
      setBusy('')
    }
  }

  if (checking) {
    return (
      <Section tone="paper">
        <Container className="max-w-md py-20">
          <p className="text-ink-soft">Checking your session…</p>
        </Container>
      </Section>
    )
  }

  if (!authed) {
    return (
      <Section tone="paper">
        <Container className="max-w-md py-16">
          <Eyebrow>Staff area</Eyebrow>
          <h1 className="font-display mt-5 text-h2 font-semibold text-ink">Donation desk</h1>
          <p className="mt-3 text-sm text-ink-soft">
            Enter the access token to review gifts, replay webhooks and issue refunds.
          </p>
          <form onSubmit={login} className="mt-8 rounded-3xl border border-ink/10 bg-paper-2/40 p-6">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink-soft">Access token</span>
              <input
                type="password"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                autoComplete="current-password"
                className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-3 text-ink outline-none focus:border-forest-600"
              />
            </label>
            {loginError ? <p className="mt-3 text-sm text-red-700">{loginError}</p> : null}
            <button
              type="submit"
              disabled={busy === 'login' || !token}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest-800 px-6 py-3 text-sm font-semibold text-paper transition hover:bg-forest-900 disabled:opacity-60"
            >
              {busy === 'login' ? 'Checking…' : 'Open the desk'}
            </button>
          </form>
        </Container>
      </Section>
    )
  }

  const summary = data?.summary || { captured: 0, refunded: 0, totalPaise: 0, monthlyPaise: 0 }
  const rows = data?.donations || []

  return (
    <Section tone="paper">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow>Staff area</Eyebrow>
            <h1 className="font-display mt-4 text-h2 font-semibold text-ink">Donation desk</h1>
          </div>
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-ink/15 px-5 py-2.5 text-sm font-semibold text-ink-soft hover:border-ink/35"
          >
            Sign out
          </button>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Captured gifts', summary.captured],
            ['Raised', formatINR(summary.totalPaise)],
            ['Monthly commitments', formatINR(summary.monthlyPaise)],
            ['Refunded', summary.refunded],
          ].map(([label, value]) => (
            <div key={label} className="rounded-3xl border border-ink/10 bg-paper-2/40 p-5">
              <p className="text-xs font-semibold tracking-[0.16em] text-ink-mute uppercase">
                {label}
              </p>
              <p className="font-display mt-2 text-2xl font-semibold text-ink">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {['donations', 'events'].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => {
                setTab(name)
                if (name === 'events') void loadEvents()
              }}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold capitalize transition ${
                tab === name ? 'bg-ink text-paper' : 'border border-ink/15 text-ink-soft hover:border-ink/35'
              }`}
            >
              {name === 'events' ? 'Webhook log' : 'Donations'}
            </button>
          ))}
        </div>

        {notice ? (
          <p className="mt-5 rounded-2xl border border-ink/10 bg-paper-2/50 px-4 py-3 text-sm text-ink-soft">
            {notice}
          </p>
        ) : null}

        {tab === 'donations' ? (
          <>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, email or receipt"
                className="w-full rounded-2xl border border-ink/15 bg-paper px-4 py-2.5 text-sm outline-none focus:border-forest-600 sm:max-w-xs"
              />
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-2xl border border-ink/15 bg-paper px-4 py-2.5 text-sm outline-none focus:border-forest-600"
              >
                <option value="">All statuses</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value} className="capitalize">
                    {value}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-6 overflow-x-auto rounded-3xl border border-ink/10">
              <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
                <thead className="bg-paper-2/60 text-xs tracking-[0.12em] text-ink-mute uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Receipt</th>
                    <th className="px-4 py-3 font-semibold">Donor</th>
                    <th className="px-4 py-3 font-semibold">Amount</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Wall</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-ink/10 align-top">
                      <td className="px-4 py-3 font-mono text-xs text-ink-soft">{row.receipt_ref}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{row.donor_name}</p>
                        <p className="text-xs text-ink-mute">{row.donor_email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{formatINR(row.amount_paise)}</p>
                        <p className="text-xs text-ink-mute capitalize">{row.frequency}</p>
                      </td>
                      <td className="px-4 py-3"><StatusChip status={row.status} /></td>
                      <td className="px-4 py-3 text-xs text-ink-soft">
                        {row.consent_public ? (row.hidden ? 'Hidden' : 'Shown') : 'Private'}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-soft">{when(row.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {row.status === 'captured' ? (
                            <button
                              type="button"
                              onClick={() => toggleHidden(row)}
                              disabled={busy === row.id}
                              className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink-soft hover:border-ink/35 disabled:opacity-50"
                            >
                              {row.hidden ? 'Show on wall' : 'Hide from wall'}
                            </button>
                          ) : null}
                          {row.status === 'captured' ? (
                            <button
                              type="button"
                              onClick={() => refund(row)}
                              disabled={busy === row.id}
                              className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-400 disabled:opacity-50"
                            >
                              Refund
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-ink-mute">
                        No donations match this view yet.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <ul className="mt-6 space-y-3">
            {events.map((event) => (
              <li
                key={event.id}
                className="rounded-3xl border border-ink/10 bg-paper-2/30 p-4 sm:flex sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-ink-soft">{event.event_type}</p>
                  <p className="mt-1 truncate font-mono text-[0.7rem] text-ink-mute">{event.event_id}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {when(event.received_at)} · {event.processed ? 'processed' : 'pending'}
                  </p>
                  {event.error ? (
                    <p className="mt-1 text-xs text-red-700">
                      {event.error}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => replay(event)}
                  disabled={busy === event.id}
                  className="mt-3 shrink-0 rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold text-ink-soft hover:border-ink/35 disabled:opacity-50 sm:mt-0"
                >
                  {busy === event.id ? 'Replaying…' : 'Replay'}
                </button>
              </li>
            ))}
            {events.length === 0 ? (
              <li className="rounded-3xl border border-dashed border-ink/15 px-4 py-10 text-center text-ink-mute">
                No webhook events recorded yet.
              </li>
            ) : null}
          </ul>
        )}
      </Container>
    </Section>
  )
}
