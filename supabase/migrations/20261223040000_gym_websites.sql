-- "Build your website": a gym buys one website, once, and it goes live by itself.
--
-- gym_websites holds the choice, the address and what the owner wrote. Paying (the razorpay function,
-- through record_razorpay_payment) sets paid_at, and that alone makes the website public. It shows while
-- the gym's GymScribe plan is active and for 7 days after, then switches off by itself and comes back on
-- renewal. Plans and prices are read live from the gym's own plans.
--
-- Only a 12-month GymScribe member can buy one. Once bought, any active plan keeps it on. Everyone else can make
-- one and see it, then buy the 12 months and the website in one payment (product 'both').

BEGIN;

-- Until when a gym is a 12-month member. The gym's own row only remembers the last plan bought, so a gym that adds
-- 3 months to its 12 would look like a 3-month one. Nobody can read or change this from the app.
CREATE TABLE public.yearly_members (
  gym_profile_id uuid PRIMARY KEY REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  until date NOT NULL
);
ALTER TABLE public.yearly_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yearly_members FROM PUBLIC, anon, authenticated;

-- Follows every payment, from Razorpay or Google Play, because both change the gym's last day.
CREATE FUNCTION public.note_yearly_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.subscription_expiry_date > coalesce(OLD.subscription_expiry_date, '-infinity')
     AND EXISTS (SELECT 1 FROM public.subscription_plans p WHERE p.plan_type = NEW.subscription_tier AND p.duration_days >= 365) THEN
    INSERT INTO public.yearly_members (gym_profile_id, until) VALUES (NEW.id, NEW.subscription_expiry_date)
    ON CONFLICT (gym_profile_id) DO UPDATE SET until = excluded.until;
  ELSIF NEW.subscription_expiry_date < OLD.subscription_expiry_date THEN
    UPDATE public.yearly_members SET until = least(until, NEW.subscription_expiry_date) WHERE gym_profile_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.note_yearly_member() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER note_yearly_member AFTER UPDATE ON public.gym_profiles FOR EACH ROW
  WHEN (OLD.subscription_expiry_date IS DISTINCT FROM NEW.subscription_expiry_date) EXECUTE FUNCTION public.note_yearly_member();

-- Gyms already on 12 months, and gyms we gave more than a year ourselves.
INSERT INTO public.yearly_members (gym_profile_id, until)
SELECT g.id, g.subscription_expiry_date FROM public.gym_profiles g
 WHERE g.subscription_expiry_date >= CURRENT_DATE
   AND (g.subscription_expiry_date > CURRENT_DATE + 366
        OR EXISTS (SELECT 1 FROM public.subscription_plans p WHERE p.plan_type = g.subscription_tier AND p.duration_days >= 365));

-- What a website costs this gym: `yearly` says it can buy it now, and `plan` is the 12 months it needs if not.
CREATE FUNCTION public.website_offer(p_gym uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('price', 4999,
    'yearly', EXISTS (SELECT 1 FROM public.yearly_members y WHERE y.gym_profile_id = p_gym AND y.until >= CURRENT_DATE),
    'plan', (SELECT jsonb_build_object('id', p.id, 'name', p.plan_name, 'price', p.price, 'days', p.duration_days)
               FROM public.subscription_plans p WHERE p.is_active AND p.duration_days >= 365 ORDER BY p.duration_days, p.price LIMIT 1))
$$;
CREATE FUNCTION public.get_my_website_offer() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.website_offer((SELECT id FROM public.gym_profiles WHERE user_id = auth.uid() LIMIT 1))
$$;

CREATE TABLE public.gym_websites (
  gym_profile_id uuid PRIMARY KEY REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  slug text CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) BETWEEN 3 AND 40),
  template text NOT NULL CHECK (template IN ('iron', 'titan', 'pulse', 'rope', 'bloom')),
  color smallint NOT NULL DEFAULT 0 CHECK (color BETWEEN 0 AND 3),
  content jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(content) = 'object' AND octet_length(content::text) <= 60000),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (paid_at IS NULL OR slug IS NOT NULL)
);
-- Only a paid website holds its address, so nobody can keep names without paying.
CREATE UNIQUE INDEX gym_websites_address ON public.gym_websites (slug) WHERE paid_at IS NOT NULL;

ALTER TABLE public.gym_websites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gym_websites FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.gym_websites TO authenticated;  -- changes go through save_my_website
GRANT SELECT ON public.gym_websites TO service_role;
CREATE POLICY "Gym owners see their own website" ON public.gym_websites FOR SELECT TO authenticated
  USING (gym_profile_id IN (SELECT id FROM public.gym_profiles WHERE user_id = (SELECT auth.uid())));

-- Free, and not a name that could pass for GymScribe itself or be needed later.
CREATE FUNCTION public.website_address_free(p_slug text, p_gym uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p_slug !~ '(gymscribe|razorpay|^xn-)'
     AND p_slug <> ALL (ARRAY['www','app','api','admin','mail','email','smtp','imap','ftp','cdn','assets','static','blog','help',
       'support','status','login','signin','signup','account','accounts','billing','pay','payment','payments','dashboard','settings',
       'site','sites','website','test','demo','dev','staging','security','bank','google','netlify','supabase','whatsapp'])
     AND NOT EXISTS (SELECT 1 FROM public.gym_websites w WHERE w.slug = p_slug AND w.paid_at IS NOT NULL AND w.gym_profile_id <> p_gym)
$$;

-- The owner's only way to change their website. Before paying it is a draft that only they can see, and it can wait
-- for an address (p_slug NULL). After paying, the address is fixed: it is on posters and in Google.
CREATE FUNCTION public.save_my_website(p_template text, p_color integer, p_slug text, p_content jsonb DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_gym uuid;
  v_ends date;
  w public.gym_websites%ROWTYPE;
BEGIN
  SELECT id, subscription_expiry_date INTO v_gym, v_ends FROM public.gym_profiles WHERE user_id = auth.uid();
  IF v_gym IS NULL THEN RAISE EXCEPTION 'NO_GYM_PROFILE'; END IF;
  IF v_ends IS NULL OR v_ends < CURRENT_DATE THEN RAISE EXCEPTION 'SUBSCRIPTION_EXPIRED'; END IF;

  SELECT * INTO w FROM public.gym_websites WHERE gym_profile_id = v_gym FOR UPDATE;
  IF w.paid_at IS NOT NULL THEN
    p_slug := w.slug;
  ELSIF p_slug IS NULL THEN
    p_slug := w.slug;
  ELSE
    IF p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_slug) NOT BETWEEN 3 AND 40 THEN RAISE EXCEPTION 'ADDRESS_INVALID'; END IF;
    IF NOT public.website_address_free(p_slug, v_gym) THEN RAISE EXCEPTION 'ADDRESS_TAKEN'; END IF;
  END IF;

  INSERT INTO public.gym_websites AS t (gym_profile_id, slug, template, color, content)
  VALUES (v_gym, p_slug, p_template, p_color, coalesce(p_content, '{}'))
  ON CONFLICT (gym_profile_id) DO UPDATE
    SET slug = excluded.slug, template = excluded.template, color = excluded.color,
        content = coalesce(p_content, t.content), updated_at = now()
  RETURNING * INTO w;
  RETURN jsonb_build_object('slug', w.slug, 'live', w.paid_at IS NOT NULL);
END $$;

-- What a visitor's page needs, and nothing else. NULL: no such website. {"off": true}: the plan ended over 7 days ago.
CREATE FUNCTION public.get_gym_website(p_slug text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN g.subscription_expiry_date IS NULL OR g.subscription_expiry_date + 7 < CURRENT_DATE
    THEN jsonb_build_object('off', true, 'gym_name', g.gym_name)
    ELSE jsonb_build_object(
      'folder', g.id, 'slug', w.slug, 'template', w.template, 'color', w.color, 'content', w.content,
      'gym_name', g.gym_name, 'phone', g.phone, 'address', g.address, 'city', g.city,
      'plans', coalesce((SELECT jsonb_agg(jsonb_build_object('plan_name', p.plan_name, 'duration_months', p.duration_months,
          'price', p.price, 'description', p.description) ORDER BY p.duration_months, p.price)
        FROM public.gym_membership_plans p WHERE p.gym_profile_id = g.id AND p.is_active), '[]'))
    END
  FROM public.gym_websites w JOIN public.gym_profiles g ON g.id = w.gym_profile_id
  WHERE w.slug = p_slug AND w.paid_at IS NOT NULL
$$;

REVOKE ALL ON FUNCTION public.website_offer(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_my_website_offer() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.website_address_free(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_my_website(text, integer, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_gym_website(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.website_offer(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_my_website_offer() TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_my_website(text, integer, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_gym_website(text) TO anon, authenticated;

-- Orders can now be for a plan, a website, or both together. Website money is kept in razorpay_orders only:
-- a platform_payments row would change what the app shows as the gym's GymScribe plan.
ALTER TABLE public.razorpay_orders
  ADD COLUMN product text NOT NULL DEFAULT 'plan' CHECK (product IN ('plan', 'website', 'both')),
  ALTER COLUMN plan_id DROP NOT NULL,
  ALTER COLUMN duration_days DROP NOT NULL,
  ADD CONSTRAINT razorpay_orders_what CHECK ((product <> 'website') = (plan_id IS NOT NULL AND duration_days IS NOT NULL));
-- One open website order of each kind per gym. Razorpay lets an order be paid once, so two windows can't both take the money.
CREATE UNIQUE INDEX razorpay_orders_open_website ON public.razorpay_orders (gym_profile_id, product) WHERE product <> 'plan' AND status = 'created';

-- Makes a paid website public. The money has arrived, so this must always end with a working address.
CREATE FUNCTION public.open_gym_website(p_gym uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_base text;
  v_slug text;
  n integer := 1;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('gym_websites_address'));
  SELECT slug INTO v_base FROM public.gym_websites WHERE gym_profile_id = p_gym;
  IF v_base IS NULL THEN
    SELECT left(regexp_replace(lower(gym_name), '[^a-z0-9]', '', 'g'), 36) INTO v_base FROM public.gym_profiles WHERE id = p_gym;
    IF length(coalesce(v_base, '')) < 3 THEN v_base := 'gym-' || left(p_gym::text, 8); END IF;
  END IF;
  v_slug := v_base;
  WHILE NOT public.website_address_free(v_slug, p_gym) LOOP
    n := n + 1;
    v_slug := rtrim(left(v_base, 35), '-') || '-' || n;
    IF n > 50 THEN v_slug := 'gym-' || p_gym::text; v_slug := left(v_slug, 40); v_slug := rtrim(v_slug, '-'); EXIT; END IF;
  END LOOP;
  INSERT INTO public.gym_websites (gym_profile_id, slug, template, paid_at) VALUES (p_gym, v_slug, 'iron', now())
  ON CONFLICT (gym_profile_id) DO UPDATE SET slug = excluded.slug, paid_at = excluded.paid_at, updated_at = now();
END $$;
REVOKE ALL ON FUNCTION public.open_gym_website(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_razorpay_payment(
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

  IF o.product <> 'plan' THEN PERFORM public.open_gym_website(o.gym_profile_id); END IF;
  IF o.product <> 'website' THEN
    INSERT INTO public.platform_payments (gym_profile_id, plan_id, amount, payment_method, transaction_id, status)
    VALUES (o.gym_profile_id, o.plan_id, 
      o.amount_paise / 100.0 - CASE o.product WHEN 'both' THEN (public.website_offer(o.gym_profile_id)->>'price')::numeric ELSE 0 END, 'Razorpay', p_payment_id, 'Completed')
    RETURNING id INTO v_payment;
  END IF;

  UPDATE public.razorpay_orders
     SET status = 'paid', payment_id = p_payment_id, platform_payment_id = v_payment, paid_at = now()
   WHERE order_id = p_order_id;
  RETURN 'PAID';
END $$;

-- A full refund takes back what that payment gave: the plan's days, the website, or both.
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
    IF o.duration_days >= 365 THEN
      UPDATE public.yearly_members SET until = until - o.duration_days WHERE gym_profile_id = o.gym_profile_id;
    END IF;
    UPDATE public.gym_profiles
       SET subscription_expiry_date = GREATEST(subscription_expiry_date - o.duration_days, CURRENT_DATE - 1)
     WHERE id = o.gym_profile_id AND subscription_expiry_date >= CURRENT_DATE;
    UPDATE public.platform_payments SET status = 'Failed' WHERE id = o.platform_payment_id;
    -- Refunded 12 months no longer count. Only another 12 months, still paid for, keeps the gym a 12-month member.
    IF o.duration_days >= 365 THEN
      DELETE FROM public.yearly_members WHERE gym_profile_id = o.gym_profile_id AND NOT EXISTS (
        SELECT 1 FROM public.platform_payments x JOIN public.subscription_plans p ON p.id = x.plan_id
         WHERE x.gym_profile_id = o.gym_profile_id AND x.status = 'Completed' AND p.duration_days >= 365);
    END IF;
  END IF;
  UPDATE public.razorpay_orders SET status = 'refunded' WHERE order_id = p_order_id;
  RETURN 'REFUNDED';
END $$;

-- Website photos. Anyone with the link can see them. A gym adds them while its GymScribe plan (or free week) is active,
-- before paying for the website too, so that the preview is real. Only to its own folder, 60 at most.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('gym_websites', 'gym_websites', true, 1048576, ARRAY['image/jpeg', 'image/png']);

CREATE FUNCTION public.website_upload_allowed(p_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_profiles g
    WHERE g.user_id = auth.uid() AND g.subscription_expiry_date >= CURRENT_DATE AND split_part(p_name, '/', 1) = g.id::text
      AND (SELECT count(*) FROM storage.objects o WHERE o.bucket_id = 'gym_websites' AND o.name LIKE g.id::text || '/%') < 60)
$$;
REVOKE ALL ON FUNCTION public.website_upload_allowed(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.website_upload_allowed(text) TO authenticated;

CREATE POLICY "Gym owners add website photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gym_websites' AND public.website_upload_allowed(name));
CREATE POLICY "Gym owners list their website photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'gym_websites' AND public.storage_path_is_mine(name));
CREATE POLICY "Gym owners remove their website photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'gym_websites' AND public.storage_path_is_mine(name));

COMMIT;
