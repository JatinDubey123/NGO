# Jivan Aahar Foundation

Official website for **Jivan Aahar Foundation**: fighting hunger and restoring dignity through every meal served.

## Stack

- React 19 + Vite 5
- React Router 7
- Tailwind CSS v4
- Vercel serverless functions in `api/` (ESM, Node 22+)
- Supabase Postgres over the REST API (`fetch`, no SDK)
- Razorpay Checkout in test mode

## Run locally

```bash
npm install
npm run dev
```

The Vite dev server serves the front end on `http://localhost:5173`. The `api/`
functions only run under `vercel dev`, so payment, contact and newsletter calls
need either `vercel dev` or a deployed preview.

```bash
npm i -g vercel   # once
vercel dev        # front end + api/ on http://localhost:3000
```

## Pages

| Path | What it is |
| --- | --- |
| `/` | Home |
| `/about` | About |
| `/programs` | Programs (old `/services` redirects here) |
| `/gallery` | Gallery |
| `/get-involved` | Give, plus the thank-you wall |
| `/thank-you?ref=...` | Post-payment receipt |
| `/contact` | Contact, wired to the real endpoint |
| `/privacy`, `/terms`, `/refund-policy` | Plain-language policies |
| `/admin` | Staff donation desk (token login) |

## How a donation works

1. The widget collects amount and frequency, then donor details and an
   **optional** consent to appear on the wall (name + amount).
2. `POST /api/checkout` validates everything server-side, creates a Razorpay
   order (or subscription), and writes a `created` row in `donations`.
3. Razorpay Checkout opens. On success the browser posts the three signed values
   to `POST /api/verify`.
4. `verify` checks the HMAC signature, fetches the payment from Razorpay, confirms
   the amount, marks the row `captured`, and emails a receipt.
5. The donor lands on `/thank-you?ref=JA-...`, which reads the row back.
6. `POST /api/webhook` independently records `payment.captured`, `payment.failed`,
   `refund.processed`, `refund.created` and `subscription.charged`. It is
   idempotent and replayable from `/admin`.

The browser is never trusted for amount, status or consent: all of it is re-read
from Razorpay and the database on the server.

## Environment

Copy `.env.example` to `.env.local` for `vercel dev`, and add the same keys in
Vercel → Project → Settings → Environment Variables.

| Key | Needed for |
| --- | --- |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | checkout and verification (`rzp_test_...` for now) |
| `RAZORPAY_WEBHOOK_SECRET` | webhook signature check |
| `RAZORPAY_PLAN_ID_MONTHLY` | monthly giving; the plan amount is what gets charged. Leave blank to hide it |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | database writes and the wall |
| `ADMIN_TOKEN` | `/admin` login (long random string) |
| `RESEND_API_KEY`, `MAIL_FROM`, `NOTIFY_EMAIL` | receipts and contact alerts (optional) |
| `SITE_URL` | absolute links in email |

`vercel env pull` writes `.env.local` for you and adds `VERCEL_OIDC_TOKEN`, a
short-lived deployment token. It belongs in that file only: never copy it into
`.env.example` or into Vercel's own variables. `npm run doctor` ignores it.

## Supabase setup

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
   Mumbai or Singapore is the closest region for Indian donors, and the free
   plan is enough for this site.
2. Open **Settings → API** and copy two values:
   - **Project URL**, like `https://abcdefgh.supabase.co`
   - the **service_role** key under Project API keys. Reveal it and copy the
     whole string.
   Do not use the `anon` key here. The server needs to bypass row level security,
   and the anon key cannot.
3. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and Run.
   It creates the tables and the two public views, and turns RLS on with no
   policies.
4. Optional, for the seminar demo: paste `supabase/seed.sql` and Run. It inserts
   22 sample gifts marked `JA-DEMO...`, 18 of which reach the wall, and it is
   safe to re-run.
5. Check **Table Editor** for `donations`, `webhook_events`, `contact_messages`
   and `subscribers`. Check **Database → Views**, or run
   `select count(*) from public_donor_wall;`, for the two read-only views.
6. Put the URL and the service_role key into `.env.local` and into Vercel, for
   both Production and Preview. Run `npm run doctor` until the Supabase line is
   ok.
7. Keep the service_role key server-side only. It bypasses every RLS policy, so
   it must never appear in `src/`, in a `VITE_` variable, or in a screenshot.

A free project pauses after about a week without activity. Opening the site or
the dashboard wakes it, and the first request after a pause can take a few
seconds.

- `donations` is the source of truth: status, amount in **paise**, consent, hidden.
- `webhook_events` stores every verified payload before processing, so a failed
  handler can be replayed from `/admin` instead of losing money events.
- `contact_messages` and `subscribers` back the two forms.
- Row level security is on with **no** policies; only the service role key reaches
  the tables, and that key exists only in serverless functions.
- `public_donor_wall` and `public_donation_stats` are read-only views that strip
  emails and hide refunded, failed or non-consented rows.

## Razorpay setup (test mode)

1. Dashboard → **Test Mode** → Account & Settings → API Keys → generate **test** keys.
2. Webhooks → add `https://<your-domain>/api/webhook` with `payment.captured`,
   `payment.failed`, `refund.processed`, `refund.created` and `subscription.charged`;
   copy the signing secret into `RAZORPAY_WEBHOOK_SECRET`.
3. Monthly giving needs a Plan created in the dashboard; put its id in
   `RAZORPAY_PLAN_ID_MONTHLY`. A subscription always charges the **plan's** amount,
   so that amount is what the widget shows, what is stored and what the receipt
   says. If the plan cannot be read, the tab stays hidden and the API answers 503.

Test cards, any CVV and any future expiry:

| Method | Value |
| --- | --- |
| Visa debit | `4100 2800 0000 1007` |
| Mastercard credit | `5555 5100 0008 1006` |
| Mastercard prepaid | `5180 2872 0009 1001` |
| RuPay credit | `6527 6589 0000 1005` |
| UPI success / failure | `success@razorpay` / `failure@razorpay` |

Card payments land on a mock bank page with Success and Failure buttons.

## Setup check

```bash
npm run doctor     # reads .env.local and prints a pass/fail list
```

It checks Node, every required variable, that Razorpay accepts the key pair, that
the `donations` table answers with the service role key, and that the monthly plan
resolves. After deploying, open `/api/health` for the same answer from inside
Vercel; it reports presence only, never a key.

## GitHub and Vercel

The repository is `github.com/JatinDubey123/NGO` and `main` tracks `origin/main`.

```bash
git status
git add -A
git commit -m "feat: ..."
git push origin main
```

- CI: `.github/workflows/ci.yml` runs `npm ci`, `npx oxlint` and `npm run build`
  on every push and pull request, and fails if an `.env` file is ever tracked.
- Vercel: Project → Settings → Git should point at this repository with `main`
  as the Production Branch. A push to `main` deploys production; a pull request
  gets its own preview URL.
- Environment variables live in Vercel, not in GitHub. Do not add them as
  Actions secrets, because the functions read them at runtime.
- `.gitignore` covers `.env*`, `.vercel`, `node_modules` and `dist`, with one
  exception for `.env.example`.
- If a key is ever committed: rotate it first (Razorpay keys, Supabase service
  role, `ADMIN_TOKEN`), then remove it from history with `git filter-repo` and
  force push. Rotating matters more than rewriting history.
- Optional: Settings → Branches → protect `main` and require the CI check before
  merging.

## Staff desk

`/admin` uses a single shared `ADMIN_TOKEN`. A successful login sets an HMAC-signed,
HttpOnly, SameSite=Strict cookie for twelve hours. From there you can filter and
search gifts, hide or restore a wall entry, refund a captured payment, and replay a
webhook event.

This is deliberately small. For a real team, replace it with individual accounts
and an audit log.

## Demo mode

Everything runs in Razorpay test mode. No real money moves. The wall is seeded with
realistic sample donors and the UI labels payments as test mode; remove
`supabase/seed.sql` data before a live launch.

## What is intentionally not done

- No 80G/12A claims and no tax receipts: the site says so plainly instead.
- No analytics, no ad cookies, no third-party trackers.
- No email double opt-in for the newsletter (single opt-in, one-click unsubscribe
  by reply until a campaign tool is chosen).
- Impact figures on the marketing pages still need verification by the foundation.

## Design system

The visual language uses warm cream paper, warm ink, deep forest green and a
marigold accent, with Fraunces for display type and Instrument Sans for UI/body.

Design tokens (colour ramps, fluid type scale, radii, motion easings) live in `src/index.css`
under `@theme`. Content is centralised in `src/data/content.js`; values marked `PLACEHOLDER`
are illustrative and need verifying with the foundation before launch.
