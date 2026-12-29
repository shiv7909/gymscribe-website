-- One free week per gym, once, and no changes after a gym's plan has ended.
--
-- 1. A new gym gets 7 free days (it was 40). Gyms that already exist keep their dates.
-- 2. The free week is given once. Deleting the account and signing up again, or using the same phone number
--    with a new email, doesn't start it again: they get what was left of the first one, or nothing.
-- 3. Once a gym's plan has ended, the database itself refuses new or changed members, plans and payments.
--    Before this, only the app's own functions checked, and direct calls to the tables got past them.
--    Reading, deleting and paying still work.

-- Only scrambled values are kept, so nothing readable is left behind when an account is deleted.
create table public.used_trials (
  key text primary key,
  ends_on date not null,
  created_at timestamptz not null default now()
);
alter table public.used_trials enable row level security;
revoke all on public.used_trials from public, anon, authenticated;
comment on table public.used_trials is 'Who already had the free week. key = sha256 of the email or phone. Delete a row to give someone another.';

create function public.trial_keys(p_email text, p_phone text) returns text[]
language sql immutable set search_path to '' as $$
  with e as (
    select split_part(lower(btrim(p_email)), '@', 2) as host,
           split_part(split_part(lower(btrim(p_email)), '@', 1), '+', 1) as name),
  v as (
    -- name+anything@ and, at Gmail, n.a.m.e@ all reach the same inbox.
    select 'email:' || case when host in ('gmail.com', 'googlemail.com') then replace(name, '.', '') || '@gmail.com'
                            else name || '@' || host end as value
      from e where name <> '' and host <> ''
    union all
    select 'phone:' || public.normalize_phone(p_phone) where public.normalize_phone(p_phone) is not null)
  select coalesce(array_agg(encode(sha256(convert_to(value, 'UTF8')), 'hex')), '{}') from v
$$;

create or replace function public.set_gym_trial() returns trigger
language plpgsql security definer set search_path to '' as $$
declare
  v_keys text[]; v_before date;
  v_ends date := current_date + 7;
begin
  -- The email they proved is theirs at sign-in, not the one sent with the form.
  select public.trial_keys(u.email, new.phone) into v_keys from auth.users u where u.id = new.user_id;
  select min(t.ends_on) into v_before from public.used_trials t where t.key = any (v_keys);

  new.subscription_tier := 'Trial';
  new.subscription_expiry_date := least(v_ends, v_before);
  new.subscription_start_date := least(current_date, new.subscription_expiry_date);

  insert into public.used_trials (key, ends_on)
  select k, new.subscription_expiry_date from unnest(v_keys) k
  on conflict (key) do nothing;
  return new;
end $$;

-- Gyms that are already here have had their trial.
insert into public.used_trials (key, ends_on)
select k, min(least(g.subscription_expiry_date, coalesce(g.created_at::date, current_date) + 40))
  from public.gym_profiles g
  join auth.users u on u.id = g.user_id
 cross join lateral unnest(public.trial_keys(u.email, g.phone)) k
 where g.subscription_expiry_date is not null
 group by k
on conflict (key) do nothing;

create function public.refuse_when_plan_ended() returns trigger
language plpgsql set search_path to '' as $$
begin
  -- Only people using the app. Payments and reminders run as the server.
  if current_user in ('authenticated', 'anon') and not exists (
       select 1 from public.gym_profiles g
        where g.id = new.gym_profile_id and g.subscription_expiry_date >= current_date) then
    raise exception 'SUBSCRIPTION_EXPIRED';
  end if;
  return new;
end $$;

create trigger a_refuse_when_plan_ended before insert or update on public.members
  for each row execute function public.refuse_when_plan_ended();
create trigger a_refuse_when_plan_ended before insert or update on public.member_subscriptions
  for each row execute function public.refuse_when_plan_ended();
create trigger a_refuse_when_plan_ended before insert or update on public.member_payments
  for each row execute function public.refuse_when_plan_ended();
create trigger a_refuse_when_plan_ended before insert or update on public.gym_membership_plans
  for each row execute function public.refuse_when_plan_ended();

revoke execute on function public.trial_keys(text, text), public.set_gym_trial(), public.refuse_when_plan_ended()
  from public, anon, authenticated;
