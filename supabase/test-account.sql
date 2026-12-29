-- Sample gym for the account Razorpay's reviewers use.
--
-- 1. Supabase > Authentication > Users > Add user: razorpay-test@gymscribe.in, a new password, "Auto Confirm User" on.
-- 2. Run this file in the SQL editor. If the account already has a gym, it changes nothing.
--
-- Sends no WhatsApp messages: the gym's templates are switched off before any member is added, and every
-- phone number is one that can't exist. To remove it all later, delete the account from Settings while signed in.

do $$
declare
  v_user uuid; v_gym uuid; v_member uuid; v_sub uuid; v_plan public.gym_membership_plans; r record;
begin
  select id into v_user from auth.users where email = 'razorpay-test@gymscribe.in';
  if v_user is null then raise exception 'Do step 1 first: the test account does not exist yet.'; end if;
  if exists (select 1 from public.gym_profiles where user_id = v_user) then
    raise notice 'The test account already has a gym. Nothing was changed.';
    return;
  end if;

  insert into public.gym_profiles (user_id, gym_name, owner_name, phone, email, address, city, is_profile_complete)
  values (v_user, 'Sample Fitness (test)', 'Test Owner', '0000000000', 'razorpay-test@gymscribe.in', '42 Example Street', 'Hyderabad', true)
  returning id into v_gym;

  update public.whatsapp_templates set is_active = false where gym_profile_id = v_gym;
  if exists (select 1 from public.whatsapp_templates where gym_profile_id = v_gym and is_active) then
    raise exception 'WhatsApp messages are still on for the test gym.';
  end if;

  -- The trial is 30 days. A review can take longer.
  update public.gym_profiles set subscription_expiry_date = current_date + 90 where id = v_gym;

  insert into public.gym_membership_plans (gym_profile_id, plan_name, duration_months, price)
  values (v_gym, 'Monthly', 1, 1000), (v_gym, 'Quarterly', 3, 2700), (v_gym, 'Yearly', 12, 9000);

  for r in select * from (values
      -- name, gender, plan, days since it started, paid
      ('Sample Member 01', 'Male',   'Monthly',    3, 1000), ('Sample Member 02', 'Female', 'Monthly',   10, 1000),
      ('Sample Member 03', 'Male',   'Monthly',   27, 1000), ('Sample Member 04', 'Female', 'Monthly',   29, 1000),
      ('Sample Member 05', 'Male',   'Monthly',   40, 1000), ('Sample Member 06', 'Female', 'Monthly',   12,  500),
      ('Sample Member 07', 'Male',   'Quarterly', 20, 2700), ('Sample Member 08', 'Female', 'Quarterly', 60, 2700),
      ('Sample Member 09', 'Male',   'Quarterly',  5,    0), ('Sample Member 10', 'Female', 'Yearly',    90, 9000),
      ('Sample Member 11', 'Male',   'Yearly',   200, 9000), ('Sample Member 12', 'Female', 'Yearly',     8, 5000)
    ) as v (name, gender, plan, days_ago, paid)
  loop
    select * into v_plan from public.gym_membership_plans where gym_profile_id = v_gym and plan_name = r.plan;

    insert into public.members (gym_profile_id, name, phone, gender, status)
    values (v_gym, r.name, '00000000' || right(r.name, 2), r.gender, 'Active') returning id into v_member;

    insert into public.member_subscriptions (member_id, gym_profile_id, gym_plan_id, plan_name, start_date, expiry_date,
                                             total_amount, discount_amount, final_amount, payment_status, is_active)
    values (v_member, v_gym, v_plan.id, v_plan.plan_name, current_date - r.days_ago,
            (current_date - r.days_ago + make_interval(months => v_plan.duration_months))::date,
            v_plan.price, 0, v_plan.price, 'Pending', true) returning id into v_sub;

    if r.paid > 0 then
      insert into public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
      values (v_sub, v_member, v_gym, r.paid, current_date - r.days_ago);
    end if;
  end loop;
end $$;
