-- Daily WhatsApp reminders that keep up with many gyms.
--
-- Before: one run at 09:00 sent everything one by one. A long list could run out of time, and each
--         kind of reminder read at most 1000 rows, so the rest were missed without a warning.
-- Now:    a short run every 2 minutes from 09:00 to 20:28 (India) sends the next 500 that are still
--         due. What is due is worked out from message_logs, so a run that stops halfway loses nothing.
--
-- Live since 23 December 2026. On a new project, go in this order: 1. this file, 2. the whatsapp-daily-check
-- function (kept in the mobile app's repository, supabase/functions), 3. the schedule at the end.

begin;

-- Reminders due today that have not been sent. The rules match the old job:
--   3 days before a plan ends, on the day, 2 days after, and 15 days after the start if money is due.
--   Skipped: people who left, people who renewed, gyms whose own GymScribe plan has ended, and
--   messages the gym has switched off.
-- A failed message is tried 3 times at most, 15 minutes apart.
-- Memberships added after 09:00 wait, so importing old members never messages them at once.
create or replace function public.due_whatsapp_reminders(p_limit integer default 500, p_now timestamptz default now())
returns table (gym_profile_id uuid, member_id uuid, subscription_id uuid, template_type text,
               meta_template_name text, occasion_key text)
language sql stable set search_path = ''
as $$
  with today as (select (p_now at time zone 'Asia/Kolkata')::date as d),
  stages (days, template_type, meta_template_name, stage_key) as (values
    (3,  'plan_expiring', 'member_plan_expiry_in_3_days', 'plan_expiring_day3'),
    (0,  'plan_expiring', 'member_plan_expiring_today',   'plan_expiring_day0'),
    (-2, 'plan_expired',  'member_plan_overdue_notice',   'plan_expired_day2')),
  due as (
    select s.id, s.member_id, s.gym_profile_id, s.created_at, st.template_type, st.meta_template_name,
           st.stage_key || '_' || s.id || '_' || s.expiry_date as occasion_key
      from today
      cross join stages st
      join public.member_subscriptions s on s.expiry_date = today.d + st.days and s.is_active
     where not exists (select 1 from public.member_subscriptions n
                        where n.member_id = s.member_id and n.is_active and n.id <> s.id
                          and n.expiry_date > s.expiry_date)
    union all
    select s.id, s.member_id, s.gym_profile_id, s.created_at, 'payment_reminder', 'member_payment_pending_reminder',
           'payment_pending_day15_' || s.id
      from today
      join public.member_subscriptions s on s.start_date = today.d - 15 and s.is_active
     where s.final_amount > (select coalesce(sum(p.amount_paid), 0) from public.member_payments p
                              where p.subscription_id = s.id))
  select due.gym_profile_id, due.member_id, due.id, due.template_type, due.meta_template_name, due.occasion_key
    from due
    cross join today
    join public.members m on m.id = due.member_id and m.status is distinct from 'Inactive'
    join public.gym_profiles g on g.id = due.gym_profile_id and g.subscription_expiry_date >= today.d
   where coalesce(due.created_at, '-infinity') < (today.d + time '09:00') at time zone 'Asia/Kolkata'
     and exists (select 1 from public.whatsapp_templates t
                  where t.gym_profile_id = due.gym_profile_id and t.template_type = due.template_type
                    and t.meta_template_name = due.meta_template_name and t.is_active)
     and not exists (select 1 from public.message_logs l
                      where l.occasion_key = due.occasion_key and l.status in ('Pending', 'Sent', 'Delivered'))
     and (select count(*) < 3 and coalesce(max(l.created_at) < p_now - interval '15 minutes', true)
            from public.message_logs l
           where l.occasion_key = due.occasion_key and l.status = 'Failed')
   order by due.occasion_key
   limit p_limit
$$;

revoke all on function public.due_whatsapp_reminders(integer, timestamptz) from public, anon, authenticated;
grant execute on function public.due_whatsapp_reminders(integer, timestamptz) to service_role;

commit;

-- 3. The schedule. On a new project, run this only after the whatsapp-daily-check function is live.
--    cron uses GMT, so 3-14 covers 08:30 to 20:28 in India, and the check on the time keeps it from 09:00.
--    Nothing is called when nothing is due.
--
-- select cron.schedule('whatsapp-daily-check', '*/2 3-14 * * *', $job$
--   select net.http_post(
--     url := 'https://drmbtcdfyxgikgjsmjbn.supabase.co/functions/v1/whatsapp-daily-check',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'x-internal-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_internal_function_secret')
--     ),
--     body := '{}'::jsonb,
--     timeout_milliseconds := 130000
--   )
--   where (now() at time zone 'Asia/Kolkata')::time >= '09:00'
--     and exists (select 1 from public.due_whatsapp_reminders(1));
-- $job$);
