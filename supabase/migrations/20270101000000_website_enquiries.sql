-- Visitors fill in a form on a gym's website, and the gym's owner sees their name and number in GymScribe under Enquiries.
--
-- The form has no sign-in, so send_website_enquiry() is open to everyone. It only ever adds a row, only for a website that is
-- on, and only so many: 3 a day from one number and 60 an hour for one gym. Nobody but the gym's owner can read them.

BEGIN;

CREATE TABLE public.website_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_profile_id uuid NOT NULL REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  phone text NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  topic text NOT NULL DEFAULT '' CHECK (length(topic) <= 80),
  plan text NOT NULL DEFAULT '' CHECK (length(plan) <= 80),
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 500),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'called', 'joined', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX website_enquiries_newest ON public.website_enquiries (gym_profile_id, created_at DESC);

ALTER TABLE public.website_enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.website_enquiries FROM PUBLIC, anon, authenticated;
-- An owner marks what came of an enquiry, or deletes it. What the visitor wrote can't be changed.
GRANT SELECT, DELETE, UPDATE (status) ON public.website_enquiries TO authenticated;
CREATE POLICY "Gym owners see their own enquiries" ON public.website_enquiries FOR SELECT TO authenticated
  USING (gym_profile_id IN (SELECT id FROM public.gym_profiles WHERE user_id = (SELECT auth.uid())));
CREATE POLICY "Gym owners mark their own enquiries" ON public.website_enquiries FOR UPDATE TO authenticated
  USING (gym_profile_id IN (SELECT id FROM public.gym_profiles WHERE user_id = (SELECT auth.uid())))
  WITH CHECK (gym_profile_id IN (SELECT id FROM public.gym_profiles WHERE user_id = (SELECT auth.uid())));
CREATE POLICY "Gym owners delete their own enquiries" ON public.website_enquiries FOR DELETE TO authenticated
  USING (gym_profile_id IN (SELECT id FROM public.gym_profiles WHERE user_id = (SELECT auth.uid())));

CREATE FUNCTION public.send_website_enquiry(p_slug text, p_name text, p_phone text, p_topic text DEFAULT '', p_plan text DEFAULT '', p_message text DEFAULT '')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_gym uuid;
  v_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 60);
  v_phone text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
BEGIN
  -- The same rule as get_gym_website: paid for, and not more than 7 days after the GymScribe plan ended.
  SELECT w.gym_profile_id INTO v_gym
    FROM public.gym_websites w JOIN public.gym_profiles g ON g.id = w.gym_profile_id
   WHERE w.slug = p_slug AND w.paid_at IS NOT NULL AND g.subscription_expiry_date + 7 >= CURRENT_DATE;
  IF v_gym IS NULL THEN RAISE EXCEPTION 'ENQUIRY_CLOSED'; END IF;
  IF v_name = '' OR v_phone !~ '^[6-9][0-9]{9}$' THEN RAISE EXCEPTION 'ENQUIRY_INVALID'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('website_enquiries'), hashtext(v_gym::text)); -- or many at once would all pass the count
  IF (SELECT count(*) FROM public.website_enquiries e WHERE e.gym_profile_id = v_gym AND e.phone = v_phone AND e.created_at > now() - interval '1 day') >= 3
     OR (SELECT count(*) FROM public.website_enquiries e WHERE e.gym_profile_id = v_gym AND e.created_at > now() - interval '1 hour') >= 60 THEN
    RAISE EXCEPTION 'ENQUIRY_TOO_MANY';
  END IF;

  INSERT INTO public.website_enquiries (gym_profile_id, name, phone, topic, plan, message)
  VALUES (v_gym, v_name, v_phone, left(btrim(coalesce(p_topic, '')), 80), left(btrim(coalesce(p_plan, '')), 80), left(btrim(coalesce(p_message, '')), 500));
END $$;
REVOKE ALL ON FUNCTION public.send_website_enquiry(text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_website_enquiry(text, text, text, text, text, text) TO anon, authenticated;

-- A website can now have a main photo and 20 more, so its folder has more room: 80 files, and not 60.
CREATE OR REPLACE FUNCTION public.website_upload_allowed(p_name text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.gym_profiles g
    WHERE g.user_id = auth.uid() AND g.subscription_expiry_date >= CURRENT_DATE AND split_part(p_name, '/', 1) = g.id::text
      AND (SELECT count(*) FROM storage.objects o WHERE o.bucket_id = 'gym_websites' AND o.name LIKE g.id::text || '/%') < 80)
$$;

COMMIT;
