-- The live member functions, copied 29 Dec 2026 before 20261229010000_correct_wrong_entries.sql.

CREATE OR REPLACE FUNCTION public.require_active_gym()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE g public.gym_profiles%ROWTYPE;
BEGIN
  SELECT * INTO g FROM public.gym_profiles WHERE user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_GYM_PROFILE'; END IF;
  IF g.subscription_expiry_date IS NULL OR g.subscription_expiry_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'SUBSCRIPTION_EXPIRED';
  END IF;
  RETURN g.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_member(p_name text, p_phone text, p_gym_plan_id uuid, p_start_date date DEFAULT CURRENT_DATE, p_discount numeric DEFAULT 0, p_amount_paid numeric DEFAULT 0, p_gender text DEFAULT NULL::text, p_dob date DEFAULT NULL::date, p_address text DEFAULT NULL::text, p_notes text DEFAULT NULL::text, p_photo_url text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_gym uuid; v_plan public.gym_membership_plans%ROWTYPE;
  v_member uuid; v_sub uuid; v_final numeric; v_start date; v_expiry date; v_status text;
  v_discount numeric := coalesce(p_discount, 0); v_paid numeric := coalesce(p_amount_paid, 0);
  v_phone text; v_gender text := nullif(initcap(btrim(coalesce(p_gender, ''))), '');
BEGIN
  v_gym := public.require_active_gym();
  IF coalesce(btrim(p_name), '') = '' OR coalesce(btrim(p_phone), '') = '' THEN RAISE EXCEPTION 'NAME_AND_PHONE_REQUIRED'; END IF;
  v_phone := public.normalize_phone(p_phone);
  IF v_phone IS NULL THEN RAISE EXCEPTION 'INVALID_PHONE: phone must be a 10-digit mobile number'; END IF;
  IF v_gender IS NOT NULL AND v_gender NOT IN ('Male','Female','Other') THEN RAISE EXCEPTION 'INVALID_GENDER'; END IF;
  IF p_dob IS NOT NULL AND p_dob > CURRENT_DATE THEN RAISE EXCEPTION 'INVALID_DOB: date of birth cannot be in the future'; END IF;
  IF v_discount < 0 OR v_paid < 0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  IF EXISTS (SELECT 1 FROM public.members m WHERE m.gym_profile_id = v_gym AND m.phone = v_phone) THEN
    RAISE EXCEPTION 'PHONE_ALREADY_EXISTS: a member with phone % already exists', v_phone;
  END IF;

  SELECT * INTO v_plan FROM public.gym_membership_plans gp WHERE gp.id = p_gym_plan_id AND gp.gym_profile_id = v_gym AND gp.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAN_NOT_FOUND'; END IF;
  IF v_discount > v_plan.price THEN RAISE EXCEPTION 'DISCOUNT_EXCEEDS_PRICE'; END IF;
  v_final := v_plan.price - v_discount;
  IF v_paid > v_final THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_AMOUNT'; END IF;
  v_start := coalesce(p_start_date, CURRENT_DATE);
  v_expiry := (v_start + make_interval(months => v_plan.duration_months))::date;

  INSERT INTO public.members (gym_profile_id, name, phone, gender, dob, address, notes, profile_url)
  VALUES (v_gym, btrim(p_name), v_phone, v_gender, p_dob, p_address, p_notes, p_photo_url)
  RETURNING id INTO v_member;

  INSERT INTO public.member_subscriptions (member_id, gym_profile_id, gym_plan_id, plan_name, start_date, expiry_date,
                                           total_amount, discount_amount, final_amount, payment_status, is_active)
  VALUES (v_member, v_gym, v_plan.id, v_plan.plan_name, v_start, v_expiry, v_plan.price, v_discount, v_final,
          CASE WHEN v_final = 0 THEN 'Paid' ELSE 'Pending' END, true)
  RETURNING id INTO v_sub;

  IF v_paid > 0 THEN
    INSERT INTO public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
    VALUES (v_sub, v_member, v_gym, v_paid, CURRENT_DATE);
  END IF;
  SELECT s.payment_status INTO v_status FROM public.member_subscriptions s WHERE s.id = v_sub;

  RETURN jsonb_build_object('member_id', v_member, 'subscription_id', v_sub, 'start_date', v_start,
    'expiry_date', v_expiry, 'final_amount', v_final, 'amount_paid', v_paid,
    'pending_amount', v_final - v_paid, 'payment_status', v_status);
END $function$;

CREATE OR REPLACE FUNCTION public.renew_member(p_member_id uuid, p_gym_plan_id uuid, p_start_date date DEFAULT NULL::date, p_discount numeric DEFAULT 0, p_amount_paid numeric DEFAULT 0, p_allow_pending boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_gym uuid; v_plan public.gym_membership_plans%ROWTYPE; v_last date;
  v_sub uuid; v_final numeric; v_start date; v_expiry date; v_status text;
  v_discount numeric := coalesce(p_discount, 0); v_paid numeric := coalesce(p_amount_paid, 0);
  v_pending numeric;
BEGIN
  v_gym := public.require_active_gym();
  PERFORM 1 FROM public.members WHERE id = p_member_id AND gym_profile_id = v_gym;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;
  IF v_discount < 0 OR v_paid < 0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;

  SELECT coalesce(sum(s.final_amount - coalesce(pp.paid, 0)), 0) INTO v_pending
  FROM public.member_subscriptions s
  LEFT JOIN LATERAL (SELECT sum(p.amount_paid) AS paid FROM public.member_payments p WHERE p.subscription_id = s.id) pp ON true
  WHERE s.member_id = p_member_id AND s.final_amount - coalesce(pp.paid, 0) > 0;

  IF v_pending > 0 AND NOT coalesce(p_allow_pending, false) THEN
    RAISE EXCEPTION 'PENDING_PAYMENT: member has Rs % pending. Clear it with record_member_payment first, or pass p_allow_pending := true', v_pending;
  END IF;

  SELECT * INTO v_plan FROM public.gym_membership_plans gp WHERE gp.id = p_gym_plan_id AND gp.gym_profile_id = v_gym AND gp.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLAN_NOT_FOUND'; END IF;
  IF v_discount > v_plan.price THEN RAISE EXCEPTION 'DISCOUNT_EXCEEDS_PRICE'; END IF;
  v_final := v_plan.price - v_discount;
  IF v_paid > v_final THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_AMOUNT'; END IF;

  SELECT max(s.expiry_date) INTO v_last FROM public.member_subscriptions s WHERE s.member_id = p_member_id AND s.is_active;
  v_start := coalesce(p_start_date, greatest(coalesce(v_last, CURRENT_DATE), CURRENT_DATE));
  v_expiry := (v_start + make_interval(months => v_plan.duration_months))::date;

  UPDATE public.member_subscriptions SET is_active = false, updated_at = now() WHERE member_id = p_member_id AND is_active;
  -- Renewal is the owner's explicit choice: an Inactive member becomes Active again
  UPDATE public.members SET status = 'Active', updated_at = now() WHERE id = p_member_id AND status = 'Inactive';

  INSERT INTO public.member_subscriptions (member_id, gym_profile_id, gym_plan_id, plan_name, start_date, expiry_date,
                                           total_amount, discount_amount, final_amount, payment_status, is_active)
  VALUES (p_member_id, v_gym, v_plan.id, v_plan.plan_name, v_start, v_expiry, v_plan.price, v_discount, v_final,
          CASE WHEN v_final = 0 THEN 'Paid' ELSE 'Pending' END, true)
  RETURNING id INTO v_sub;

  IF v_paid > 0 THEN
    INSERT INTO public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
    VALUES (v_sub, p_member_id, v_gym, v_paid, CURRENT_DATE);
  END IF;
  SELECT s.payment_status INTO v_status FROM public.member_subscriptions s WHERE s.id = v_sub;

  RETURN jsonb_build_object('member_id', p_member_id, 'subscription_id', v_sub, 'start_date', v_start,
    'expiry_date', v_expiry, 'final_amount', v_final, 'amount_paid', v_paid,
    'pending_amount', v_final - v_paid, 'payment_status', v_status,
    'pending_before_renewal', v_pending);
END $function$;

CREATE OR REPLACE FUNCTION public.record_member_payment(p_subscription_id uuid, p_amount numeric, p_payment_date date DEFAULT CURRENT_DATE)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_gym uuid; v_sub public.member_subscriptions%ROWTYPE; v_paid numeric; v_status text;
        v_date date := coalesce(p_payment_date, CURRENT_DATE);
BEGIN
  v_gym := public.require_active_gym();
  IF coalesce(p_amount, 0) <= 0 THEN RAISE EXCEPTION 'INVALID_AMOUNT'; END IF;
  IF v_date > CURRENT_DATE THEN RAISE EXCEPTION 'INVALID_PAYMENT_DATE: payment date cannot be in the future'; END IF;
  SELECT * INTO v_sub FROM public.member_subscriptions WHERE id = p_subscription_id AND gym_profile_id = v_gym FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SUBSCRIPTION_NOT_FOUND'; END IF;
  SELECT coalesce(sum(p.amount_paid), 0) INTO v_paid FROM public.member_payments p WHERE p.subscription_id = v_sub.id;
  IF p_amount > v_sub.final_amount - v_paid THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_BALANCE'; END IF;

  INSERT INTO public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
  VALUES (v_sub.id, v_sub.member_id, v_gym, p_amount, v_date);

  SELECT s.payment_status INTO v_status FROM public.member_subscriptions s WHERE s.id = v_sub.id;
  RETURN jsonb_build_object('subscription_id', v_sub.id, 'amount_paid_total', v_paid + p_amount,
    'pending_amount', v_sub.final_amount - v_paid - p_amount, 'payment_status', v_status);
END $function$;

CREATE OR REPLACE FUNCTION public.toggle_member_status(p_member_id uuid)
 RETURNS members
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_member public.members;
  v_current_status text;
  v_running public.member_subscriptions%rowtype;
  v_days_left int;
  v_pending numeric;
begin
  select status into v_current_status from public.members where id = p_member_id;
  if not found then
    raise exception 'MEMBER_NOT_FOUND';
  end if;

  if v_current_status = 'Inactive' then
    -- Inactive -> Active: pending must be cleared, then a plan must be chosen.
    select coalesce(sum(d.due), 0) into v_pending
    from (
      select s.final_amount - coalesce((select sum(p.amount_paid) from public.member_payments p where p.subscription_id = s.id), 0) as due
      from public.member_subscriptions s
      where s.member_id = p_member_id
    ) d
    where d.due > 0;

    if v_pending > 0 then
      raise exception 'PENDING_PAYMENT: this member has Rs % pending. Clear it before making them Active.', v_pending;
    end if;

    -- Activation happens through renew_member (it picks the gym plan, sets start/expiry and activates).
    raise exception 'PLAN_REQUIRED: choose a gym plan to activate this member (use prepare_member_renewal, then renew_member).';
  end if;

  -- Active -> Inactive: no pending check; only blocked while a plan is running
  select * into v_running
  from public.member_subscriptions
  where member_id = p_member_id and is_active = true and expiry_date >= current_date
  order by expiry_date desc
  limit 1;

  if found then
    v_days_left := v_running.expiry_date - current_date;
    raise exception 'ACTIVE_PLAN_RUNNING: this member still has % day(s) left on % (expires %). They can only be made Inactive once this plan is overdue.',
      v_days_left, v_running.plan_name, v_running.expiry_date;
  end if;

  -- Close the plan FIRST (subscription trigger force-sets members.status when expiry is past)
  update public.member_subscriptions
  set is_active = false, updated_at = now()
  where member_id = p_member_id and is_active = true;

  -- Final, authoritative write to status -- must be last.
  update public.members
  set status = 'Inactive', updated_at = now()
  where id = p_member_id
  returning * into v_member;

  return v_member;
end;
$function$;

CREATE OR REPLACE FUNCTION public.mark_member_left(p_member_id uuid, p_last_day date DEFAULT NULL::date, p_extra_amount numeric DEFAULT 0, p_amount_paid numeric DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_gym uuid := public.require_active_gym();
  v_status text; v_last public.member_subscriptions%rowtype; v_sub uuid;
  v_amount numeric := round(coalesce(p_extra_amount, 0), 2);
  v_paid numeric := round(coalesce(p_amount_paid, 0), 2);
begin
  select status into v_status from public.members where id = p_member_id and gym_profile_id = v_gym for update;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
  if v_status = 'Inactive' then raise exception 'ALREADY_LEFT'; end if;

  if p_last_day is null then
    if v_amount <> 0 or v_paid <> 0 then raise exception 'INVALID_LAST_DAY'; end if;
  else
    if not (v_amount >= 0 and v_paid >= 0) or 'NaN'::numeric in (v_amount, v_paid) then raise exception 'INVALID_AMOUNT'; end if;
    if v_paid > v_amount then raise exception 'PAYMENT_EXCEEDS_AMOUNT'; end if;

    select * into v_last from public.member_subscriptions
     where member_id = p_member_id order by expiry_date desc limit 1;
    if not found or p_last_day <= v_last.expiry_date or p_last_day > current_date then
      raise exception 'INVALID_LAST_DAY';
    end if;

    insert into public.member_subscriptions (member_id, gym_profile_id, gym_plan_id, plan_name, start_date, expiry_date,
                                             total_amount, discount_amount, final_amount, payment_status, is_active, kind)
    values (p_member_id, v_gym, v_last.gym_plan_id, 'Extra days', v_last.expiry_date, p_last_day,
            v_amount, 0, v_amount, case when v_amount = 0 then 'Paid' else 'Pending' end, false, 'extra_days')
    returning id into v_sub;

    if v_paid > 0 then
      insert into public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
      values (v_sub, p_member_id, v_gym, v_paid, current_date);
    end if;
  end if;

  -- Still refuses while a plan is running, which also undoes everything above.
  perform public.toggle_member_status(p_member_id);
  return jsonb_build_object('member_id', p_member_id, 'subscription_id', v_sub, 'pending_amount', v_amount - v_paid);
end $function$;

CREATE OR REPLACE FUNCTION public.rejoin_member(p_member_id uuid, p_gym_plan_id uuid, p_extra_paid numeric, p_start_date date DEFAULT NULL::date, p_discount numeric DEFAULT 0, p_amount_paid numeric DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_gym uuid := public.require_active_gym();
  v_status text; v_row record; v_pay numeric; v_due numeric := 0; v_plan_due numeric := 0;
  v_left numeric := round(p_extra_paid, 2);
begin
  select status into v_status from public.members where id = p_member_id and gym_profile_id = v_gym for update;
  if not found then raise exception 'MEMBER_NOT_FOUND'; end if;
  if v_status <> 'Inactive' then raise exception 'NOT_LEFT'; end if;
  -- Wait for any payment being recorded right now, so the balance below is final.
  perform 1 from public.member_subscriptions where member_id = p_member_id for update;

  select coalesce(sum(d.due) filter (where d.kind = 'plan'), 0), coalesce(sum(d.due) filter (where d.kind = 'extra_days'), 0)
    into v_plan_due, v_due
  from (select s.kind, s.final_amount - coalesce((select sum(p.amount_paid) from public.member_payments p
                                                   where p.subscription_id = s.id), 0) as due
          from public.member_subscriptions s where s.member_id = p_member_id) d
  where d.due > 0;

  if v_plan_due > 0 then raise exception 'PENDING_PAYMENT: Rs % is due on an earlier plan', v_plan_due; end if;
  if v_left is null or v_left = 'NaN'::numeric or v_left < 0 then raise exception 'INVALID_AMOUNT'; end if;
  if v_left > v_due then raise exception 'PAYMENT_EXCEEDS_BALANCE'; end if;

  for v_row in
    select s.id, s.final_amount - coalesce((select sum(p.amount_paid) from public.member_payments p
                                             where p.subscription_id = s.id), 0) as due
      from public.member_subscriptions s
     where s.member_id = p_member_id and s.kind = 'extra_days'
     order by s.start_date
  loop
    continue when v_row.due <= 0;
    v_pay := least(v_left, v_row.due);
    v_left := v_left - v_pay;
    -- The concession comes off first, so the payment below settles the balance exactly.
    if v_pay < v_row.due then
      update public.member_subscriptions
         set final_amount = final_amount - (v_row.due - v_pay), concession_amount = concession_amount + (v_row.due - v_pay),
             concession_date = current_date, payment_status = 'Paid', updated_at = now()
       where id = v_row.id;
    end if;
    if v_pay > 0 then
      insert into public.member_payments (subscription_id, member_id, gym_profile_id, amount_paid, payment_date)
      values (v_row.id, p_member_id, v_gym, v_pay, current_date);
    end if;
  end loop;

  return public.renew_member(p_member_id => p_member_id, p_gym_plan_id => p_gym_plan_id, p_start_date => p_start_date,
                             p_discount => p_discount, p_amount_paid => p_amount_paid)
      || jsonb_build_object('extra_days_paid', round(p_extra_paid, 2), 'concession', v_due - round(p_extra_paid, 2));
end $function$;

CREATE OR REPLACE FUNCTION public.get_member_details(p_member_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE
  v_result jsonb;
  v_status text;
  v_pending numeric;
  v_pending_subs jsonb;
  v_running_expiry date;
  v_last_expiry date;
  v_days int;
  v_overdue_days int;
  v_has_pending boolean;
  v_primary text;
  v_block text;
BEGIN
  SELECT jsonb_build_object(
    'member', to_jsonb(m) || jsonb_build_object('status',
        CASE WHEN coalesce(m.status, 'Active') = 'Inactive' THEN 'Inactive'
             WHEN EXISTS (SELECT 1 FROM public.member_subscriptions s0
                          WHERE s0.member_id = m.id AND s0.is_active AND s0.expiry_date >= CURRENT_DATE) THEN 'Active'
             ELSE 'Expired' END),
    'summary', jsonb_build_object(
      'total_billed', coalesce((SELECT sum(s1.final_amount) FROM public.member_subscriptions s1 WHERE s1.member_id = m.id), 0),
      'total_paid', coalesce((SELECT sum(p1.amount_paid) FROM public.member_payments p1 WHERE p1.member_id = m.id), 0),
      'total_due', coalesce((SELECT sum(s1.final_amount) FROM public.member_subscriptions s1 WHERE s1.member_id = m.id), 0)
                   - coalesce((SELECT sum(p1.amount_paid) FROM public.member_payments p1 WHERE p1.member_id = m.id), 0),
      'payments_count', (SELECT count(*) FROM public.member_payments p1 WHERE p1.member_id = m.id)),
    'subscriptions', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'plan_name', s.plan_name, 'start_date', s.start_date, 'expiry_date', s.expiry_date,
        'total_amount', s.total_amount, 'discount_amount', s.discount_amount, 'final_amount', s.final_amount,
        'amount_paid', coalesce(pp.paid, 0), 'pending_amount', s.final_amount - coalesce(pp.paid, 0),
        'payment_status', s.payment_status, 'is_active', s.is_active) ORDER BY s.start_date DESC)
      FROM public.member_subscriptions s
      LEFT JOIN LATERAL (SELECT sum(p.amount_paid) AS paid FROM public.member_payments p WHERE p.subscription_id = s.id) pp ON true
      WHERE s.member_id = m.id), '[]'::jsonb),
    'payments', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', p.id, 'subscription_id', p.subscription_id,
        'amount_paid', p.amount_paid, 'payment_date', p.payment_date) ORDER BY p.payment_date DESC, p.created_at DESC)
      FROM public.member_payments p WHERE p.member_id = m.id), '[]'::jsonb)
  ) INTO v_result
  FROM public.members m
  WHERE m.id = p_member_id AND m.gym_profile_id = public.current_gym_id();
  IF v_result IS NULL THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;

  v_status := v_result->'member'->>'status';

  -- unpaid plans (always checked first)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'subscription_id', d.id, 'plan_name', d.plan_name, 'total_amount', d.final_amount,
           'amount_paid', d.paid, 'pending_amount', d.due, 'expiry_date', d.expiry_date) ORDER BY d.expiry_date), '[]'::jsonb),
         coalesce(sum(d.due), 0)
    INTO v_pending_subs, v_pending
  FROM (
    SELECT s.id, s.plan_name, s.final_amount, s.expiry_date,
           coalesce(pp.paid, 0) AS paid, s.final_amount - coalesce(pp.paid, 0) AS due
    FROM public.member_subscriptions s
    LEFT JOIN LATERAL (SELECT sum(p.amount_paid) AS paid FROM public.member_payments p WHERE p.subscription_id = s.id) pp ON true
    WHERE s.member_id = p_member_id AND s.final_amount - coalesce(pp.paid, 0) > 0
  ) d;
  v_has_pending := v_pending > 0;

  SELECT max(expiry_date) FILTER (WHERE is_active AND expiry_date >= CURRENT_DATE),
         max(expiry_date)
    INTO v_running_expiry, v_last_expiry
  FROM public.member_subscriptions WHERE member_id = p_member_id;

  v_days := CASE WHEN v_status = 'Active' THEN v_running_expiry - CURRENT_DATE END;
  v_overdue_days := CASE WHEN v_status = 'Expired' AND v_last_expiry IS NOT NULL THEN CURRENT_DATE - v_last_expiry END;

  v_primary := CASE WHEN v_has_pending THEN 'PAY_PENDING'
                    WHEN v_status = 'Inactive' THEN 'ACTIVATE'
                    WHEN v_status = 'Expired' THEN 'RENEW'
                    ELSE 'NONE' END;

  v_block := CASE WHEN v_status = 'Inactive' THEN 'ALREADY_INACTIVE'
                  WHEN v_status = 'Active' THEN 'ACTIVE_PLAN_RUNNING' END;

  RETURN v_result || jsonb_build_object('actions', jsonb_build_object(
    'membership_status', v_status,
    'days_remaining', v_days,
    'is_overdue', v_status = 'Expired',
    'overdue_days', v_overdue_days,
    'has_pending', v_has_pending,
    'pending_amount', v_pending,
    'pending_subscriptions', v_pending_subs,
    'primary_action', v_primary,
    'can_renew', v_status <> 'Inactive' AND NOT v_has_pending,
    'renew_next_step', CASE WHEN v_has_pending THEN 'PAY_PENDING' ELSE 'CHOOSE_PLAN' END,
    'can_activate', v_status = 'Inactive' AND NOT v_has_pending,
    'activate_next_step', CASE WHEN v_status <> 'Inactive' THEN NULL WHEN v_has_pending THEN 'PAY_PENDING' ELSE 'CHOOSE_PLAN' END,
    'can_make_inactive', v_status = 'Expired',
    'make_inactive_blocked_reason', v_block));
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_members_list(p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_gender text DEFAULT NULL::text)
 RETURNS TABLE(member_id uuid, name text, phone text, gender text, profile_url text, plan_name text, start_date date, expiry_date date, days_remaining integer, membership_status text, pending_amount numeric, total_count bigint, member_status text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  WITH g AS (SELECT public.current_gym_id() AS id),
  q AS (SELECT replace(replace(replace(btrim(coalesce(p_search, '')), '\', '\\'), '%', '\%'), '_', '\_') AS esc),
  paid AS (
    SELECT p.subscription_id, sum(p.amount_paid) AS paid
    FROM public.member_payments p JOIN g ON p.gym_profile_id = g.id GROUP BY 1),
  subs AS (
    SELECT s.member_id, s.plan_name, s.start_date, s.expiry_date, s.is_active, s.final_amount - coalesce(pd.paid, 0) AS due
    FROM public.member_subscriptions s JOIN g ON s.gym_profile_id = g.id
    LEFT JOIN paid pd ON pd.subscription_id = s.id),
  due AS (SELECT sb.member_id, sum(sb.due) AS pending FROM subs sb GROUP BY 1),
  latest AS (
    SELECT DISTINCT ON (sb.member_id) sb.member_id, sb.plan_name, sb.start_date, sb.expiry_date, sb.is_active
    FROM subs sb ORDER BY sb.member_id, sb.expiry_date DESC, sb.is_active DESC),
  x AS (
    SELECT m.id AS member_id, m.name, m.phone, m.gender, m.profile_url,
           ls.plan_name, ls.start_date, ls.expiry_date,
           (ls.expiry_date - CURRENT_DATE)::int AS days_remaining,
           CASE WHEN m.status = 'Inactive' THEN 'Inactive'
                WHEN ls.is_active AND ls.expiry_date >= CURRENT_DATE THEN 'Active'
                ELSE 'Expired' END AS membership_status,
           coalesce(d.pending, 0) AS pending_amount,
           m.status AS member_status
    FROM public.members m
    JOIN g ON m.gym_profile_id = g.id
    CROSS JOIN q
    LEFT JOIN latest ls ON ls.member_id = m.id
    LEFT JOIN due d ON d.member_id = m.id
    WHERE (q.esc = '' OR m.name ILIKE '%' || q.esc || '%' OR m.phone ILIKE '%' || q.esc || '%')
      AND (coalesce(p_gender, '') = '' OR lower(m.gender) = lower(p_gender)))
  SELECT x.member_id, x.name, x.phone, x.gender, x.profile_url,
         CASE WHEN x.membership_status = 'Inactive' THEN NULL ELSE x.plan_name END,
         CASE WHEN x.membership_status = 'Inactive' THEN NULL ELSE x.start_date END,
         CASE WHEN x.membership_status = 'Inactive' THEN NULL ELSE x.expiry_date END,
         CASE WHEN x.membership_status = 'Inactive' THEN NULL ELSE x.days_remaining END,
         x.membership_status, x.pending_amount, count(*) OVER (), x.member_status
  FROM x
  WHERE CASE WHEN coalesce(p_status, '') = '' THEN x.membership_status <> 'Inactive'
             ELSE lower(x.membership_status) = lower(p_status) END
  ORDER BY x.name, x.member_id
  LIMIT LEAST(GREATEST(p_limit, 1), 200) OFFSET GREATEST(p_offset, 0)
$function$;

CREATE OR REPLACE FUNCTION public.update_member_status_on_subscription()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  -- Only the current (is_active) plan drives stored status; old plans never do.
  IF NOT NEW.is_active THEN RETURN NEW; END IF;
  -- Inactive is the owner's manual decision. Never override it automatically.
  IF EXISTS (SELECT 1 FROM public.members WHERE id = NEW.member_id AND status = 'Inactive') THEN RETURN NEW; END IF;
  IF NEW.expiry_date < CURRENT_DATE THEN
    UPDATE public.members SET status = 'Expired' WHERE id = NEW.member_id AND status IS DISTINCT FROM 'Expired';
  ELSE
    UPDATE public.members SET status = 'Active'  WHERE id = NEW.member_id AND status IS DISTINCT FROM 'Active';
  END IF;
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.update_subscription_payment_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_paid numeric; v_final numeric; v_new text;
BEGIN
  SELECT coalesce(sum(p.amount_paid), 0) INTO v_paid FROM public.member_payments p WHERE p.subscription_id = NEW.subscription_id;
  SELECT s.final_amount INTO v_final FROM public.member_subscriptions s WHERE s.id = NEW.subscription_id;
  v_new := CASE WHEN v_paid >= v_final THEN 'Paid' WHEN v_paid > 0 THEN 'Partial' ELSE 'Pending' END;
  UPDATE public.member_subscriptions SET payment_status = v_new
   WHERE id = NEW.subscription_id AND payment_status IS DISTINCT FROM v_new;
  RETURN NEW;
END $function$;
