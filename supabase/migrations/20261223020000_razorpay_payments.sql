-- Paying for GymScribe on the website with Razorpay.
--
-- razorpay_orders remembers what we asked Razorpay to charge, and for which gym. A payment only
-- counts when it matches one of these rows. Only the razorpay edge function (service_role) can
-- read or change them. Recording a payment adds a 'Completed' platform_payments row, and the
-- existing trigger apply_platform_payment then extends the gym, keeping its unused days.

BEGIN;

CREATE TABLE public.razorpay_orders (
  order_id text PRIMARY KEY,
  gym_profile_id uuid NOT NULL REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.subscription_plans(id),
  duration_days integer NOT NULL CHECK (duration_days > 0),
  amount_paise integer NOT NULL CHECK (amount_paise >= 100),
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'paid', 'refunded')),
  payment_id text UNIQUE,
  platform_payment_id uuid REFERENCES public.platform_payments(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX razorpay_orders_gym_created ON public.razorpay_orders (gym_profile_id, created_at);
CREATE INDEX razorpay_orders_plan ON public.razorpay_orders (plan_id);
CREATE INDEX razorpay_orders_platform_payment ON public.razorpay_orders (platform_payment_id);

ALTER TABLE public.razorpay_orders ENABLE ROW LEVEL SECURITY;  -- no policies: owners have no access
REVOKE ALL ON public.razorpay_orders FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.razorpay_orders TO service_role;

-- Counts a captured payment once, however many times Razorpay or the browser reports it.
CREATE FUNCTION public.record_razorpay_payment(
  p_order_id text, p_payment_id text, p_amount_paise integer, p_currency text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  o public.razorpay_orders%ROWTYPE;
  v_payment uuid;
BEGIN
  SELECT * INTO o FROM public.razorpay_orders WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'UNKNOWN_ORDER'; END IF;
  IF o.status = 'paid' THEN RETURN 'ALREADY_PAID'; END IF;
  IF o.status = 'refunded' THEN RETURN 'REFUNDED'; END IF;
  IF p_payment_id IS NULL OR p_currency IS DISTINCT FROM 'INR' OR p_amount_paise IS DISTINCT FROM o.amount_paise THEN
    RAISE EXCEPTION 'PAYMENT_MISMATCH';
  END IF;

  INSERT INTO public.platform_payments (gym_profile_id, plan_id, amount, payment_method, transaction_id, status)
  VALUES (o.gym_profile_id, o.plan_id, o.amount_paise / 100.0, 'Razorpay', p_payment_id, 'Completed')
  RETURNING id INTO v_payment;

  UPDATE public.razorpay_orders
     SET status = 'paid', payment_id = p_payment_id, platform_payment_id = v_payment, paid_at = now()
   WHERE order_id = p_order_id;
  RETURN 'PAID';
END $$;

-- A full refund takes back the days that payment added. Days the gym already had stay.
CREATE FUNCTION public.record_razorpay_refund(p_order_id text, p_payment_id text)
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

  UPDATE public.gym_profiles
     SET subscription_expiry_date = GREATEST(subscription_expiry_date - o.duration_days, CURRENT_DATE - 1)
   WHERE id = o.gym_profile_id AND subscription_expiry_date >= CURRENT_DATE;
  UPDATE public.platform_payments SET status = 'Failed' WHERE id = o.platform_payment_id;
  UPDATE public.razorpay_orders SET status = 'refunded' WHERE order_id = p_order_id;
  RETURN 'REFUNDED';
END $$;

REVOKE ALL ON FUNCTION public.record_razorpay_payment(text, text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_razorpay_refund(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_razorpay_payment(text, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_razorpay_refund(text, text) TO service_role;

COMMIT;
