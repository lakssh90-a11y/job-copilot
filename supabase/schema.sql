-- supabase/schema.sql
-- Paste into the Supabase SQL Editor and press Run. Safe to re-run on the
-- same schema (it does not alter columns of tables that already exist).

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  headline    text,
  location    text,
  preferences jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.resumes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title      text not null,
  content    jsonb not null default '{}'::jsonb,
  raw_text   text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index if not exists resumes_one_primary
  on public.resumes (user_id) where is_primary;

create table if not exists public.jobs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source      text not null default 'manual',
  external_id text,
  company     text not null,
  title       text not null,
  location    text,
  url         text,
  description text,
  status      text not null default 'saved'
              check (status in ('saved','applied','interview','offer','rejected','withdrawn')),
  match_score smallint check (match_score between 0 and 100),
  notes       text,
  applied_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, source, external_id)
);

create index if not exists jobs_user_status on public.jobs (user_id, status);

-- Composite foreign keys stop one user linking to another user's rows.
create table if not exists public.resume_versions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  resume_id  uuid not null,
  job_id     uuid,
  content    jsonb not null,
  ats_score  smallint check (ats_score between 0 and 100),
  keywords   jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resume_id, user_id)
    references public.resumes (id, user_id) on delete cascade,
  foreign key (job_id, user_id)
    references public.jobs (id, user_id) on delete set null (job_id)
);

create index if not exists versions_user_job on public.resume_versions (user_id, job_id);

create table if not exists public.company_intel (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company    text not null,
  summary    jsonb not null default '{}'::jsonb,
  sources    jsonb not null default '[]'::jsonb,
  fetched_at timestamptz not null default now(),
  unique (user_id, company)
);

-- Daily call counter so one account cannot drain your API credits.
create table if not exists public.api_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null default current_date,
  calls   integer not null default 0,
  primary key (user_id, day)
);

create or replace function public.bump_usage(p_user uuid)
returns integer language sql set search_path = '' as $$
  insert into public.api_usage as u (user_id, calls) values (p_user, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1
  returning calls;
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

do $$
declare t text; owner_col text;
begin
  foreach t in array array['profiles','resumes','jobs','resume_versions','company_intel'] loop
    owner_col := case when t = 'profiles' then 'id' else 'user_id' end;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
       using ((select auth.uid()) = %I) with check ((select auth.uid()) = %I)',
      t, owner_col, owner_col);
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated, service_role', t);
  end loop;

  foreach t in array array['profiles','resumes','jobs','resume_versions'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format(
      'create trigger touch before update on public.%I
       for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Usage counter is server-only.
alter table public.api_usage enable row level security;
revoke all on public.api_usage from anon, authenticated;
grant select, insert, update on public.api_usage to service_role;
revoke execute on function public.bump_usage(uuid) from public, anon, authenticated;
grant execute on function public.bump_usage(uuid) to service_role;

-- Tracker stages and follow-ups (safe to re-run)
alter table public.jobs drop constraint if exists jobs_status_check;
update public.jobs set status = 'interviewing' where status = 'interview';
update public.jobs set status = 'rejected' where status = 'withdrawn';
alter table public.jobs add constraint jobs_status_check
  check (status in ('saved','tailored','applied','interviewing','offer','rejected'));
alter table public.jobs add column if not exists follow_up_at date;
-- scores, company intel, prep plan, cover letter and outreach per job
alter table public.jobs add column if not exists analysis jsonb not null default '{}'::jsonb;
