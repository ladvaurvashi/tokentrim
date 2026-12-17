-- TokenTrim schema. Run once in the Supabase SQL editor (or `supabase db push`).
--
-- Privacy: public report data (reports) and private contact details (leads) live
-- in separate tables. The public report page only ever reads `reports`.
-- Security: row-level security is on with no policies, and the anon and
-- authenticated roles get no grants. Only the server, using the secret key
-- (service_role), can read or write. The browser never talks to the database.

create extension if not exists pgcrypto;

-- ---------- Reports: what a shared link shows ----------
create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  public_id      text not null unique check (public_id ~ '^[A-Za-z0-9_-]{10,32}$'),
  workload       jsonb not null,
  results        jsonb not null,
  prices_checked date not null,
  created_at     timestamptz not null default now()
);

-- ---------- Leads: private, never exposed publicly ----------
create table public.leads (
  id           uuid primary key default gen_random_uuid(),
  report_id    uuid not null references public.reports (id) on delete cascade,
  email        text not null check (char_length(email) between 3 and 254),
  company_name text check (char_length(company_name) <= 120),
  role         text check (char_length(role) <= 80),
  spend_band   text check (spend_band in ('under_1k', '1k_10k', '10k_50k', '50k_plus')),
  intent       text not null check (intent in ('save_report', 'meterline_call', 'price_alert')),
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'failed')),
  created_at   timestamptz not null default now()
);
create index leads_report_id_idx on public.leads (report_id);
create index leads_email_idx on public.leads (lower(email), created_at desc);

-- ---------- Counters: shared, atomic rate limits and the LLM spend cap ----------
create table public.counters (
  key        text primary key,
  total      bigint not null,
  expires_at timestamptz not null
);
create index counters_expires_at_idx on public.counters (expires_at);

alter table public.reports  enable row level security;
alter table public.leads    enable row level security;
alter table public.counters enable row level security;
revoke all on public.reports, public.leads, public.counters from anon, authenticated;

-- Atomically add p_amount to a counter and return the new total. A single
-- INSERT .. ON CONFLICT DO UPDATE takes a row lock, so two concurrent requests
-- can't both read the old value. An expired counter restarts from p_amount.
create or replace function public.counter_add(p_key text, p_amount bigint, p_ttl_seconds integer)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total bigint;
begin
  insert into public.counters as c (key, total, expires_at)
  values (p_key, p_amount, now() + make_interval(secs => p_ttl_seconds))
  on conflict (key) do update
    set total      = case when c.expires_at <= now() then excluded.total else c.total + excluded.total end,
        expires_at = case when c.expires_at <= now() then excluded.expires_at else c.expires_at end
  returning total into v_total;

  -- Housekeeping: about 1 call in 100 clears long-expired counters.
  if random() < 0.01 then
    delete from public.counters where expires_at < now() - interval '1 day';
  end if;

  return v_total;
end;
$$;

-- Save a report and its lead in one transaction, so a lead never points at a
-- missing report and a failed lead insert leaves no orphan report.
create or replace function public.save_report_with_lead(
  p_public_id      text,
  p_workload       jsonb,
  p_results        jsonb,
  p_prices_checked date,
  p_email          text,
  p_company_name   text,
  p_role           text,
  p_spend_band     text,
  p_intent         text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report_id uuid;
  v_lead_id   uuid;
begin
  insert into public.reports (public_id, workload, results, prices_checked)
  values (p_public_id, p_workload, p_results, p_prices_checked)
  returning id into v_report_id;

  insert into public.leads (report_id, email, company_name, role, spend_band, intent)
  values (v_report_id, p_email, p_company_name, p_role, p_spend_band, p_intent)
  returning id into v_lead_id;

  return v_lead_id;
end;
$$;

revoke execute on function public.counter_add(text, bigint, integer) from public, anon, authenticated;
revoke execute on function public.save_report_with_lead(text, jsonb, jsonb, date, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.counter_add(text, bigint, integer) to service_role;
grant execute on function public.save_report_with_lead(text, jsonb, jsonb, date, text, text, text, text, text) to service_role;
