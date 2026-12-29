-- Correct wrong entries, and never sell the same days twice.
--
-- 1. renew_member refuses a start date before the days already sold end. Before, it cut off paid days, and
--    a member could show as Active on one screen and Overdue on another. An empty start date works as before.
-- 2. The owner can correct or remove a payment, correct the current membership, or undo a renewal.
--    Every correction is kept in member_corrections, with the old and new values.
-- Corrections send no WhatsApp message: those triggers only run when a row is added.

begin;

CREATE OR REPLACE FUNCTION public.renew_member(p_member_id uuid, p_gym_plan_id uuid, p_start_date date DEFAULT NULL::date, p_discount numeric DEFAULT 0, p_amount_paid numeric DEFAULT 0, p_allow_pending boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_gym uuid; v_plan public.gym_membership_plans%ROWTYPE; v_last date; v_end date;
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
  SELECT max(s.expiry_date) INTO v_end FROM public.member_subscriptions s WHERE s.member_id = p_member_id;
  IF v_start < v_end THEN
    RAISE EXCEPTION 'START_BEFORE_PLAN_ENDS: already paid until %, so the new plan cannot start earlier', v_end;
  END IF;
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

create table public.member_corrections (
  id uuid primary key default gen_random_uuid(),
  gym_profile_id uuid not null references public.gym_profiles(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null check (kind in ('payment_changed', 'payment_removed', 'membership_changed', 'membership_removed')),
  before jsonb not null,
  after jsonb,
  created_at timestamptz not null default now()
);
create index member_corrections_member on public.member_corrections (member_id, created_at desc);
create index member_corrections_gym on public.member_corrections (gym_profile_id);
alter table public.member_corrections enable row level security;
revoke all on public.member_corrections from public, anon, authenticated;
grant select, insert on public.member_corrections to authenticated;
create policy "Gym owners read their corrections" on public.member_corrections for select to authenticated
  using (gym_profile_id = (select public.current_gym_id()));
create policy "Gym owners add their corrections" on public.member_corrections for insert to authenticated
  with check (gym_profile_id = (select public.current_gym_id()));

-- Changes the amount and date of a payment, or removes it.
create function public.correct_member_payment(
  p_payment_id uuid, p_amount numeric default null, p_payment_date date default null, p_remove boolean default false
) returns jsonb language plpgsql set search_path to '' as $$
declare
  v_gym uuid := public.require_active_gym();
  v_old public.member_payments%rowtype; v_new public.member_payments%rowtype;
  v_final numeric; v_others numeric; v_paid numeric; v_amount numeric := round(p_amount, 2);
begin
  select * into v_old from public.member_payments where id = p_payment_id and gym_profile_id = v_gym;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  -- The membership is locked first, as record_member_payment does, so two changes can't pass the check together.
  select final_amount into v_final from public.member_subscriptions where id = v_old.subscription_id for update;
  select * into v_old from public.member_payments where id = p_payment_id for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  select coalesce(sum(amount_paid), 0) into v_others from public.member_payments
   where subscription_id = v_old.subscription_id and id <> p_payment_id;

  if coalesce(p_remove, false) then
    delete from public.member_payments where id = p_payment_id;
    v_paid := v_others;
  else
    if v_amount is null or v_amount = 'NaN'::numeric or v_amount <= 0 then raise exception 'INVALID_AMOUNT'; end if;
    if p_payment_date > current_date then raise exception 'INVALID_PAYMENT_DATE'; end if;
    if v_amount > v_final - v_others then raise exception 'PAYMENT_EXCEEDS_BALANCE'; end if;
    update public.member_payments set amount_paid = v_amount, payment_date = coalesce(p_payment_date, payment_date)
     where id = p_payment_id returning * into v_new;
    v_paid := v_others + v_amount;
  end if;

  update public.member_subscriptions
     set payment_status = case when v_paid >= v_final then 'Paid' when v_paid > 0 then 'Partial' else 'Pending' end, updated_at = now()
   where id = v_old.subscription_id;
  insert into public.member_corrections (gym_profile_id, member_id, kind, before, after)
  values (v_gym, v_old.member_id, case when v_new.id is null then 'payment_removed' else 'payment_changed' end,
          to_jsonb(v_old), case when v_new.id is not null then to_jsonb(v_new) end);
  return jsonb_build_object('member_id', v_old.member_id, 'pending_amount', v_final - v_paid);
end $$;

-- Changes the plan, start date or discount of the current membership. Anything left null stays as it is.
create function public.correct_membership(
  p_subscription_id uuid, p_gym_plan_id uuid default null, p_start_date date default null, p_discount numeric default null
) returns jsonb language plpgsql set search_path to '' as $$
declare
  v_gym uuid := public.require_active_gym();
  v_old public.member_subscriptions%rowtype; v_new public.member_subscriptions%rowtype;
  v_plan public.gym_membership_plans%rowtype;
  v_months int; v_start date; v_end date; v_discount numeric; v_paid numeric;
begin
  select * into v_old from public.member_subscriptions where id = p_subscription_id and gym_profile_id = v_gym for update;
  if not found then raise exception 'SUBSCRIPTION_NOT_FOUND'; end if;
  if not v_old.is_active or v_old.kind <> 'plan' then raise exception 'NOT_CURRENT_MEMBERSHIP'; end if;

  v_new := v_old;
  if p_gym_plan_id is null or p_gym_plan_id is not distinct from v_old.gym_plan_id then
    -- The same plan keeps the price and length it was sold with, even if the plan has changed since.
    v_months := (extract(year from v_old.expiry_date) - extract(year from v_old.start_date)) * 12
              + extract(month from v_old.expiry_date) - extract(month from v_old.start_date);
  else
    select * into v_plan from public.gym_membership_plans where id = p_gym_plan_id and gym_profile_id = v_gym and is_active;
    if not found then raise exception 'PLAN_NOT_FOUND'; end if;
    v_months := v_plan.duration_months;
    v_new.gym_plan_id := v_plan.id; v_new.plan_name := v_plan.plan_name; v_new.total_amount := v_plan.price;
  end if;

  v_start := coalesce(p_start_date, v_old.start_date);
  select max(expiry_date) into v_end from public.member_subscriptions where member_id = v_old.member_id and id <> v_old.id;
  if v_start <> v_old.start_date and v_start < v_end then
    raise exception 'START_BEFORE_PLAN_ENDS: already paid until %, so this plan cannot start earlier', v_end;
  end if;

  v_discount := round(coalesce(p_discount, v_old.discount_amount, 0), 2);
  if v_discount = 'NaN'::numeric or v_discount < 0 then raise exception 'INVALID_AMOUNT'; end if;
  if v_discount > v_new.total_amount then raise exception 'DISCOUNT_EXCEEDS_PRICE'; end if;
  select coalesce(sum(amount_paid), 0) into v_paid from public.member_payments where subscription_id = v_old.id;
  if v_paid > v_new.total_amount - v_discount then raise exception 'PAID_MORE_THAN_PLAN: Rs % is already paid', v_paid; end if;

  update public.member_subscriptions
     set gym_plan_id = v_new.gym_plan_id, plan_name = v_new.plan_name, total_amount = v_new.total_amount,
         discount_amount = v_discount, final_amount = v_new.total_amount - v_discount, start_date = v_start,
         -- Untouched dates stay exactly as sold.
         expiry_date = case when v_start = v_old.start_date and v_new.gym_plan_id is not distinct from v_old.gym_plan_id
                            then v_old.expiry_date else (v_start + make_interval(months => v_months))::date end,
         payment_status = case when v_paid >= v_new.total_amount - v_discount then 'Paid' when v_paid > 0 then 'Partial' else 'Pending' end,
         updated_at = now()
   where id = v_old.id returning * into v_new;
  insert into public.member_corrections (gym_profile_id, member_id, kind, before, after)
  values (v_gym, v_old.member_id, 'membership_changed', to_jsonb(v_old), to_jsonb(v_new));
  return jsonb_build_object('member_id', v_old.member_id, 'start_date', v_new.start_date, 'expiry_date', v_new.expiry_date,
                            'pending_amount', v_new.final_amount - v_paid);
end $$;

-- A sent receipt points at its membership. Undoing a renewal keeps the message in the log, without the link.
alter table public.message_logs
  drop constraint message_logs_subscription_id_fkey,
  add constraint message_logs_subscription_id_fkey foreign key (subscription_id)
    references public.member_subscriptions(id) on delete set null;

-- Undoes a renewal made by mistake: removes it with its payments, and brings back the plan before it.
create function public.undo_renewal(p_subscription_id uuid) returns jsonb language plpgsql set search_path to '' as $$
declare
  v_gym uuid := public.require_active_gym();
  v_old public.member_subscriptions%rowtype; v_previous uuid; v_payments jsonb;
begin
  select * into v_old from public.member_subscriptions where id = p_subscription_id and gym_profile_id = v_gym for update;
  if not found then raise exception 'SUBSCRIPTION_NOT_FOUND'; end if;
  if not v_old.is_active or v_old.kind <> 'plan' then raise exception 'NOT_CURRENT_MEMBERSHIP'; end if;
  select id into v_previous from public.member_subscriptions
   where member_id = v_old.member_id and id <> v_old.id and kind = 'plan' order by expiry_date desc, created_at desc limit 1;
  if not found then raise exception 'FIRST_MEMBERSHIP'; end if;

  select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb) into v_payments from public.member_payments p where p.subscription_id = v_old.id;
  insert into public.member_corrections (gym_profile_id, member_id, kind, before)
  values (v_gym, v_old.member_id, 'membership_removed', to_jsonb(v_old) || jsonb_build_object('payments', v_payments));
  delete from public.member_payments where subscription_id = v_old.id;
  delete from public.member_subscriptions where id = v_old.id;
  update public.member_subscriptions set is_active = true, updated_at = now() where id = v_previous;
  return jsonb_build_object('member_id', v_old.member_id, 'subscription_id', v_previous);
end $$;

revoke all on function public.correct_member_payment(uuid, numeric, date, boolean) from public, anon;
revoke all on function public.correct_membership(uuid, uuid, date, numeric) from public, anon;
revoke all on function public.undo_renewal(uuid) from public, anon;
grant execute on function public.correct_member_payment(uuid, numeric, date, boolean) to authenticated;
grant execute on function public.correct_membership(uuid, uuid, date, numeric) to authenticated;
grant execute on function public.undo_renewal(uuid) to authenticated;

commit;
