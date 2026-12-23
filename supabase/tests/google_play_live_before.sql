-- TEST FIXTURE ONLY: the parts of the live database (read 23 Dec 2026) that Google Play purchases touch.
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE TABLE public.gym_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_tier text DEFAULT 'Trial' CHECK (subscription_tier IN ('Trial','Quarterly','HalfYearly','Yearly')),
  subscription_start_date date, subscription_expiry_date date);
CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_type text NOT NULL, duration_days int NOT NULL);
CREATE TABLE public.google_play_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_token text NOT NULL UNIQUE,
  gym_profile_id uuid NOT NULL REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.subscription_plans(id),
  product_id text NOT NULL, base_plan_id text, offer_id text, order_id text,
  subscription_state text NOT NULL, expiry_time timestamptz NOT NULL, auto_renewing boolean,
  last_verified_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());

CREATE FUNCTION public.apply_google_play_purchase(
  p_gym_profile_id uuid, p_plan_id uuid, p_product_id text, p_purchase_token text,
  p_base_plan_id text, p_offer_id text, p_order_id text,
  p_state text, p_expiry timestamptz, p_auto_renewing boolean)
RETURNS date LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_owner uuid; v_type text; v_exp date;
BEGIN
  IF p_state NOT IN ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD') THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_ACTIVE';
  END IF;
  IF p_expiry <= now() THEN RAISE EXCEPTION 'SUBSCRIPTION_NOT_ACTIVE'; END IF;
  SELECT gym_profile_id INTO v_owner FROM public.google_play_purchases
   WHERE purchase_token = p_purchase_token FOR UPDATE;
  IF v_owner IS NOT NULL AND v_owner <> p_gym_profile_id THEN RAISE EXCEPTION 'TOKEN_ALREADY_USED'; END IF;
  SELECT plan_type INTO v_type FROM public.subscription_plans WHERE id = p_plan_id;
  INSERT INTO public.google_play_purchases AS g
    (purchase_token, gym_profile_id, plan_id, product_id, base_plan_id, offer_id,
     order_id, subscription_state, expiry_time, auto_renewing, last_verified_at)
  VALUES (p_purchase_token, p_gym_profile_id, p_plan_id, p_product_id, p_base_plan_id, p_offer_id,
          p_order_id, p_state, p_expiry, p_auto_renewing, now())
  ON CONFLICT (purchase_token) DO UPDATE SET
    subscription_state = EXCLUDED.subscription_state, expiry_time = EXCLUDED.expiry_time,
    auto_renewing = EXCLUDED.auto_renewing, order_id = COALESCE(EXCLUDED.order_id, g.order_id),
    last_verified_at = now();
  v_exp := (p_expiry AT TIME ZONE 'Asia/Kolkata')::date;
  UPDATE public.gym_profiles
     SET subscription_tier = COALESCE(v_type, subscription_tier),
         subscription_start_date = CASE
           WHEN subscription_expiry_date IS NULL OR subscription_expiry_date < CURRENT_DATE
             THEN CURRENT_DATE ELSE subscription_start_date END,
         subscription_expiry_date = v_exp
   WHERE id = p_gym_profile_id;
  RETURN v_exp;
END $$;

CREATE FUNCTION public.sync_google_play_purchase(
  p_purchase_token text, p_state text, p_expiry timestamptz,
  p_auto_renewing boolean, p_voided boolean DEFAULT false)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_gym uuid; v_is_latest boolean; v_day date; v_live boolean;
BEGIN
  SELECT gym_profile_id INTO v_gym FROM public.google_play_purchases
   WHERE purchase_token = p_purchase_token FOR UPDATE;
  IF v_gym IS NULL THEN RETURN 'UNKNOWN_TOKEN'; END IF;
  UPDATE public.google_play_purchases
     SET subscription_state = CASE WHEN p_voided THEN 'VOIDED' ELSE p_state END,
         expiry_time = COALESCE(p_expiry, expiry_time),
         auto_renewing = COALESCE(p_auto_renewing, auto_renewing), last_verified_at = now()
   WHERE purchase_token = p_purchase_token;
  SELECT NOT EXISTS (
    SELECT 1 FROM public.google_play_purchases o
     WHERE o.gym_profile_id = v_gym AND o.purchase_token <> p_purchase_token
       AND o.subscription_state <> 'VOIDED'
       AND o.expiry_time > COALESCE(p_expiry, now())) INTO v_is_latest;
  IF NOT v_is_latest THEN RETURN 'SUPERSEDED'; END IF;
  v_live := NOT p_voided AND p_state IN ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD')
            AND p_expiry > now();
  IF p_voided THEN
    UPDATE public.gym_profiles SET subscription_expiry_date = CURRENT_DATE - 1 WHERE id = v_gym;
    RETURN 'REVOKED';
  ELSIF v_live THEN
    v_day := (p_expiry AT TIME ZONE 'Asia/Kolkata')::date;
    UPDATE public.gym_profiles SET subscription_expiry_date = v_day WHERE id = v_gym;
    RETURN 'EXTENDED';
  ELSIF p_state = 'SUBSCRIPTION_STATE_CANCELED' AND p_expiry > now() THEN
    RETURN 'CANCELLED_KEEPS_ACCESS';
  ELSE
    v_day := (p_expiry AT TIME ZONE 'Asia/Kolkata')::date;
    UPDATE public.gym_profiles
       SET subscription_expiry_date = LEAST(COALESCE(subscription_expiry_date, v_day), v_day)
     WHERE id = v_gym;
    RETURN 'ENDED';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.apply_google_play_purchase(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_google_play_purchase(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean) TO service_role;
REVOKE ALL ON FUNCTION public.sync_google_play_purchase(text,text,timestamptz,boolean,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_google_play_purchase(text,text,timestamptz,boolean,boolean) TO service_role;
