-- ============================================================
-- Jivan Aahar Foundation — donations backend (Supabase/Postgres)
-- Run in the Supabase SQL editor, then run seed.sql for demo data.
-- ============================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------- donations
create table if not exists public.donations (
  id              uuid primary key default gen_random_uuid(),
  receipt_ref     text not null unique,
  order_id        text,
  payment_id      text unique,
  subscription_id text,
  amount_paise    integer not null check (amount_paise between 10000 and 50000000),
  currency        text not null default 'INR',
  frequency       text not null default 'one-time'
                  check (frequency in ('one-time', 'monthly')),
  status          text not null default 'created'
                  check (status in ('created', 'captured', 'failed', 'refunded')),
  method          text,
  donor_name      text not null,
  donor_email     text,
  display_name    text,
  is_anonymous    boolean not null default false,
  consent_public  boolean not null default false,
  consent_at      timestamptz,
  hidden          boolean not null default false,
  impact_label    text,
  receipt_sent_at timestamptz,
  captured_at     timestamptz,
  refunded_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists donations_status_idx
  on public.donations (status);
create index if not exists donations_captured_idx
  on public.donations (captured_at desc) where status = 'captured';
create index if not exists donations_order_idx
  on public.donations (order_id);
create index if not exists donations_subscription_idx
  on public.donations (subscription_id);

-- ------------------------------------------------------- webhook inbox
create table if not exists public.webhook_events (
  id           uuid primary key default gen_random_uuid(),
  event_id     text not null unique,
  event_type   text not null,
  payload      jsonb not null,
  signature    text,
  verified     boolean not null default false,
  processed    boolean not null default false,
  processed_at timestamptz,
  error        text,
  received_at  timestamptz not null default now()
);

-- ----------------------------------------------------------- contacts
create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name  text not null,
  email      text not null,
  phone      text,
  subject    text not null,
  message    text not null,
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);

-- -------------------------------------------------------- subscribers
create table if not exists public.subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null,
  source     text not null default 'footer',
  confirmed  boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists subscribers_email_uidx
  on public.subscribers (lower(email));

-- --------------------------------------------------------- updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists donations_touch_updated_at on public.donations;
create trigger donations_touch_updated_at
  before update on public.donations
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------ public wall view
-- Only captured, consented, non-hidden rows. Names are anonymised here, so
-- the API can never expose an identifier the donor did not agree to.
create or replace view public.public_donor_wall as
select
  d.id,
  case
    when d.is_anonymous then 'A kind donor'
    else coalesce(nullif(btrim(d.display_name), ''), 'A kind donor')
  end as name,
  d.is_anonymous,
  d.amount_paise,
  d.impact_label,
  d.frequency,
  d.captured_at
from public.donations d
where d.status = 'captured'
  and d.consent_public
  and not d.hidden
  and d.captured_at is not null;

create or replace view public.public_donation_stats as
select
  count(*)::int as donor_count,
  coalesce(sum(amount_paise), 0)::bigint as total_paise,
  coalesce(sum(case when frequency = 'monthly' then amount_paise else 0 end), 0)::bigint
    as monthly_paise,
  count(*) filter (where captured_at > now() - interval '30 days')::int as last_30_days
from public.donations
where status = 'captured';

-- ------------------------------------------------------------ security
-- RLS on with no policies: only the service-role key (server side) reads or
-- writes. The wall is exposed only through the views above.
alter table public.donations enable row level security;
alter table public.webhook_events enable row level security;
alter table public.contact_messages enable row level security;
alter table public.subscribers enable row level security;

revoke all on public.public_donor_wall from anon, authenticated;
revoke all on public.public_donation_stats from anon, authenticated;
revoke all on public.donations, public.webhook_events,
  public.contact_messages, public.subscribers from anon, authenticated;

grant select on public.public_donor_wall, public.public_donation_stats
  to service_role;
grant all on public.donations, public.webhook_events,
  public.contact_messages, public.subscribers to service_role;
