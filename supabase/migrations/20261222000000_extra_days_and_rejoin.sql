-- Extra days: a member kept training after their plan ended, didn't pay, and left.
-- Rejoin: when they come back, the owner collects those days or gives a concession.
-- Only adds to the database. No existing function, row or rule is changed.

begin;

alter table public.member_subscriptions
  add column kind text not null default 'plan'
    constraint member_subs_kind_valid check (kind in ('plan', 'extra_days')),
  add column concession_amount numeric not null default 0
    constraint member_subs_concession_valid check (concession_amount >= 0 and (concession_amount = 0 or kind = 'extra_days')),
  add column concession_date date;

comment on column public.member_subscriptions.kind is
  'plan: a membership that was sold. extra_days: days trained after a plan ended, recorded when the member left.';
comment on column public.member_subscriptions.concession_amount is
  'Part of an extra_days charge the owner let go. Already taken off final_amount.';

-- Marks a member as left. With p_last_day, first records the days trained since the last plan ended.
create function public.mark_member_left(
  p_member_id uuid, p_last_day date default null, p_extra_amount numeric default 0, p_amount_paid numeric default 0
) returns jsonb language plpgsql set search_path to '' as $$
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
end $$;

-- Brings back a member who left owing extra days. p_extra_paid is what they pay for those days;
-- the rest is the owner's concession. Unpaid plans still have to be paid in full first.
create function public.rejoin_member(
  p_member_id uuid, p_gym_plan_id uuid, p_extra_paid numeric,
  p_start_date date default null, p_discount numeric default 0, p_amount_paid numeric default 0
) returns jsonb language plpgsql set search_path to '' as $$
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
end $$;

revoke all on function public.mark_member_left(uuid, date, numeric, numeric) from public, anon;
revoke all on function public.rejoin_member(uuid, uuid, numeric, date, numeric, numeric) from public, anon;
grant execute on function public.mark_member_left(uuid, date, numeric, numeric) to authenticated;
grant execute on function public.rejoin_member(uuid, uuid, numeric, date, numeric, numeric) to authenticated;

commit;
