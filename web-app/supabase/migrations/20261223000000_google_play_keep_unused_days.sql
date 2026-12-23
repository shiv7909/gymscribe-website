-- Keep a gym's unused trial / paid days when it buys, renews or switches a Google Play plan.
--
-- Before: both functions COPIED Google's expiry date onto the gym, wiping any days it still had.
-- Now:    the gym's date only moves by the CHANGE in Google's date since we last looked
--         (google_play_purchases.expiry_time). The same notification twice = no change = no extra days.
--
-- No table changes. All date arithmetic lives in sync_google_play_purchase; apply_* calls it.
-- Deploy together with verify-google-play-purchase sending p_linked_purchase_token
-- (without it a plan switch that Google itself credits would be counted twice).

BEGIN;

CREATE OR REPLACE FUNCTION public.sync_google_play_purchase(
  p_purchase_token text, p_state text, p_expiry timestamptz,
  p_auto_renewing boolean, p_voided boolean DEFAULT false)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  c_live constant text[] := ARRAY['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
                                  'SUBSCRIPTION_STATE_CANCELED'];  -- cancelled = paid until expiry
  c_ended constant text[] := ARRAY['SUBSCRIPTION_STATE_EXPIRED','SUBSCRIPTION_STATE_ON_HOLD',
                                   'SUBSCRIPTION_STATE_PAUSED','REPLACED'];
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_gym uuid; v_gym_day date; v_old public.google_play_purchases%ROWTYPE;
  v_from date; v_to date; v_left integer;
BEGIN
  SELECT gym_profile_id INTO v_gym FROM public.google_play_purchases
   WHERE purchase_token = p_purchase_token;
  IF v_gym IS NULL THEN RETURN 'UNKNOWN_TOKEN'; END IF;

  -- one change at a time per gym, then read the purchase as it is now
  SELECT subscription_expiry_date INTO v_gym_day FROM public.gym_profiles
   WHERE id = v_gym FOR UPDATE;
  SELECT * INTO v_old FROM public.google_play_purchases
   WHERE purchase_token = p_purchase_token FOR UPDATE;
  v_gym_day := COALESCE(v_gym_day, v_today);
  p_expiry := COALESCE(p_expiry, v_old.expiry_time);
  v_from := (v_old.expiry_time AT TIME ZONE 'Asia/Kolkata')::date;

  -- A refunded purchase stays refunded, unless Google later sells a further period on it.
  IF v_old.subscription_state = 'VOIDED'
     AND (p_voided OR p_state IS NULL OR p_state <> ALL (c_live) OR p_expiry <= v_old.expiry_time) THEN
    RETURN 'REVOKED';
  END IF;

  IF p_voided OR p_state = ANY (c_ended) THEN
    -- Take back only the days still to come from THIS purchase. Natural expiry: none left, no change.
    v_left := GREATEST(v_from - v_today, 0);
    IF v_left > 0 THEN
      v_gym_day := v_gym_day - v_left;
      IF v_gym_day <= v_today THEN v_gym_day := v_today - 1; END IF;  -- nothing else left: stop now
      UPDATE public.gym_profiles SET subscription_expiry_date = v_gym_day WHERE id = v_gym;
    END IF;
    UPDATE public.google_play_purchases
       SET subscription_state = CASE WHEN p_voided THEN 'VOIDED' ELSE p_state END,
           -- a refund keeps the refunded date, so those days can never be added back
           expiry_time = CASE WHEN p_voided THEN expiry_time ELSE LEAST(p_expiry, expiry_time, now()) END,
           auto_renewing = COALESCE(p_auto_renewing, auto_renewing),
           last_verified_at = now()
     WHERE purchase_token = p_purchase_token;
    RETURN CASE WHEN p_voided THEN 'REVOKED' ELSE 'ENDED' END;
  END IF;

  IF p_state IS NULL OR p_state <> ALL (c_live) THEN RETURN 'IGNORED'; END IF;  -- e.g. payment pending

  -- Live purchase: add only the days we have not counted yet.
  -- After a break (hold, pause, refund, or a brand-new purchase) counting starts from today.
  IF v_old.subscription_state <> ALL (c_live) THEN v_from := GREATEST(v_from, v_today); END IF;
  v_to := (p_expiry AT TIME ZONE 'Asia/Kolkata')::date;
  UPDATE public.google_play_purchases
     SET subscription_state = p_state,
         expiry_time = GREATEST(p_expiry, expiry_time),
         auto_renewing = COALESCE(p_auto_renewing, auto_renewing),
         last_verified_at = now()
   WHERE purchase_token = p_purchase_token;
  IF p_expiry > v_old.expiry_time THEN
    UPDATE public.gym_profiles
       SET subscription_expiry_date = GREATEST(v_gym_day + GREATEST(v_to - v_from, 0), v_to)
     WHERE id = v_gym;
    RETURN 'EXTENDED';
  END IF;
  RETURN CASE WHEN p_state = 'SUBSCRIPTION_STATE_CANCELED' THEN 'CANCELLED_KEEPS_ACCESS' ELSE 'UNCHANGED' END;
END $$;
REVOKE ALL ON FUNCTION public.sync_google_play_purchase(text,text,timestamptz,boolean,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_google_play_purchase(text,text,timestamptz,boolean,boolean) TO service_role;

-- New optional last argument, so the old version must go (otherwise two versions would exist).
DROP FUNCTION public.apply_google_play_purchase(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean);
CREATE FUNCTION public.apply_google_play_purchase(
  p_gym_profile_id uuid, p_plan_id uuid, p_product_id text, p_purchase_token text,
  p_base_plan_id text, p_offer_id text, p_order_id text,
  p_state text, p_expiry timestamptz, p_auto_renewing boolean,
  p_linked_purchase_token text DEFAULT NULL)
RETURNS date
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_owner uuid; v_exp date;
BEGIN
  IF p_state IS NULL OR p_expiry IS NULL OR p_expiry <= now()
     OR p_state NOT IN ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD') THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_ACTIVE';
  END IF;

  PERFORM 1 FROM public.gym_profiles WHERE id = p_gym_profile_id FOR UPDATE;

  SELECT gym_profile_id INTO v_owner FROM public.google_play_purchases
   WHERE purchase_token = p_purchase_token;
  IF v_owner IS NOT NULL AND v_owner <> p_gym_profile_id THEN
    RAISE EXCEPTION 'TOKEN_ALREADY_USED';
  END IF;

  UPDATE public.gym_profiles
     SET subscription_tier = COALESCE((SELECT plan_type FROM public.subscription_plans WHERE id = p_plan_id),
                                      subscription_tier),
         subscription_start_date = CASE
           WHEN subscription_expiry_date IS NULL OR subscription_expiry_date < v_today
             THEN v_today ELSE subscription_start_date END
   WHERE id = p_gym_profile_id;

  IF v_owner IS NULL THEN
    -- Plan switch / re-subscribe: Google already moved the old purchase's leftover time into this one.
    IF EXISTS (SELECT 1 FROM public.google_play_purchases
                WHERE purchase_token = p_linked_purchase_token AND gym_profile_id = p_gym_profile_id) THEN
      PERFORM public.sync_google_play_purchase(p_linked_purchase_token, 'REPLACED', now(), false);
    END IF;
    -- starts at "now" with nothing counted; the sync below adds the bought days
    INSERT INTO public.google_play_purchases
      (purchase_token, gym_profile_id, plan_id, product_id, base_plan_id, offer_id,
       order_id, subscription_state, expiry_time, auto_renewing)
    VALUES (p_purchase_token, p_gym_profile_id, p_plan_id, p_product_id, p_base_plan_id, p_offer_id,
            p_order_id, 'NEW', now(), p_auto_renewing);
  ELSE
    UPDATE public.google_play_purchases SET order_id = COALESCE(p_order_id, order_id)
     WHERE purchase_token = p_purchase_token;
  END IF;

  IF public.sync_google_play_purchase(p_purchase_token, p_state, p_expiry, p_auto_renewing) = 'REVOKED' THEN
    RAISE EXCEPTION 'SUBSCRIPTION_NOT_ACTIVE';  -- refunded purchase cannot be restored
  END IF;

  SELECT subscription_expiry_date INTO v_exp FROM public.gym_profiles WHERE id = p_gym_profile_id;
  RETURN v_exp;
END $$;
REVOKE ALL ON FUNCTION public.apply_google_play_purchase(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_google_play_purchase(uuid,uuid,text,text,text,text,text,text,timestamptz,boolean,text) TO service_role;

COMMIT;
