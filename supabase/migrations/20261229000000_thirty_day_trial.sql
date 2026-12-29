-- A new gym gets 30 free days (it was 7), still only once. Gyms that already exist keep their dates.

create or replace function public.set_gym_trial() returns trigger
language plpgsql security definer set search_path to '' as $$
declare
  v_keys text[]; v_before date;
  v_ends date := current_date + 30;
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

comment on table public.used_trials is 'Who already had the free days. key = sha256 of the email or phone. Delete a row to give someone another.';
