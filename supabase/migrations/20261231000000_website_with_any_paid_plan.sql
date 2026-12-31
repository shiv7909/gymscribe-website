-- A gym website can now be bought with any paid GymScribe plan (3, 6 or 12 months), not only with 12 months.
-- A gym on the free trial still needs a plan first, or buys 12 months and the website together.
-- The website stays on while the plan is active and for 7 days after, as before (get_gym_website).
--
-- yearly_members, and `yearly` in website_offer(), now mean "has a paid plan". The names stay, because the razorpay
-- function that is running reads them, so it needs no change.

BEGIN;

COMMENT ON TABLE public.yearly_members IS 'Until when a gym has a paid GymScribe plan of any length, which lets it buy a website. It was for 12-month plans only until 31 Dec 2026.';

CREATE OR REPLACE FUNCTION public.note_yearly_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.subscription_expiry_date > coalesce(OLD.subscription_expiry_date, '-infinity')
     AND EXISTS (SELECT 1 FROM public.subscription_plans p WHERE p.plan_type = NEW.subscription_tier) THEN
    INSERT INTO public.yearly_members (gym_profile_id, until) VALUES (NEW.id, NEW.subscription_expiry_date)
    ON CONFLICT (gym_profile_id) DO UPDATE SET until = excluded.until;
  ELSIF NEW.subscription_expiry_date < OLD.subscription_expiry_date THEN
    UPDATE public.yearly_members SET until = least(until, NEW.subscription_expiry_date) WHERE gym_profile_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;

-- Gyms already on a paid plan.
INSERT INTO public.yearly_members AS y (gym_profile_id, until)
SELECT g.id, g.subscription_expiry_date FROM public.gym_profiles g
 WHERE g.subscription_expiry_date >= CURRENT_DATE
   AND EXISTS (SELECT 1 FROM public.subscription_plans p WHERE p.plan_type = g.subscription_tier)
ON CONFLICT (gym_profile_id) DO UPDATE SET until = greatest(y.until, excluded.until);

-- As before, except that refunding any plan, not only 12 months, takes the right to buy a website back.
CREATE OR REPLACE FUNCTION public.record_razorpay_refund(p_order_id text, p_payment_id text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE o public.razorpay_orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.razorpay_orders WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'UNKNOWN_ORDER'; END IF;
  IF o.status = 'refunded' THEN RETURN 'ALREADY_REFUNDED'; END IF;
  -- Another attempt on the same order was refunded, not the payment we counted.
  IF o.status = 'paid' AND o.payment_id IS DISTINCT FROM p_payment_id THEN RETURN 'OTHER_PAYMENT'; END IF;
  IF o.status = 'created' THEN RETURN 'NOT_COUNTED'; END IF;

  IF o.product <> 'plan' THEN
    UPDATE public.gym_websites SET paid_at = NULL, updated_at = now() WHERE gym_profile_id = o.gym_profile_id;
  END IF;
  IF o.product <> 'website' THEN
    -- The trigger note_yearly_member shortens yearly_members together with the gym's last day.
    UPDATE public.gym_profiles
       SET subscription_expiry_date = GREATEST(subscription_expiry_date - o.duration_days, CURRENT_DATE - 1)
     WHERE id = o.gym_profile_id AND subscription_expiry_date >= CURRENT_DATE;
    UPDATE public.platform_payments SET status = 'Failed' WHERE id = o.platform_payment_id;
    -- Days left over from the free trial don't count. Only another plan that is still paid for does.
    DELETE FROM public.yearly_members WHERE gym_profile_id = o.gym_profile_id AND NOT EXISTS (
      SELECT 1 FROM public.platform_payments x JOIN public.subscription_plans p ON p.id = x.plan_id
       WHERE x.gym_profile_id = o.gym_profile_id AND x.status = 'Completed');
  END IF;
  UPDATE public.razorpay_orders SET status = 'refunded' WHERE order_id = p_order_id;
  RETURN 'REFUNDED';
END $$;

COMMIT;
