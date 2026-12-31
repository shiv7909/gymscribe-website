-- Personal training plans: what one member does from Monday to Sunday, for a number of weeks.
--
-- Only the gym's owner sees any of this. No trigger here sends a message, and there is no money in it.
-- Weeks run from Monday to Sunday. Week 1 is the week the plan starts in, and the plan ends on the last week's Sunday.
-- `week` holds the seven days, Monday first: [{"title": "Chest", "moves": [{"name": "Bench press", "amount": "4 × 10"}]}, ...].
-- A day with no title is a rest day. `changes` holds the weeks that differ, by number: {"3": [seven days]}.

BEGIN;

CREATE FUNCTION public.training_week_ok(p_week jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT coalesce(CASE WHEN jsonb_typeof(p_week) = 'array' AND jsonb_array_length(p_week) = 7 AND octet_length(p_week::text) <= 20000 THEN (
    SELECT bool_and(CASE WHEN jsonb_typeof(d->'title') = 'string' AND jsonb_typeof(d->'moves') = 'array' THEN
      length(d->>'title') <= 60 AND jsonb_array_length(d->'moves') <= 20
      AND (d->>'title' <> '' OR jsonb_array_length(d->'moves') = 0)
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(d->'moves') m
        WHERE (jsonb_typeof(m->'name') = 'string' AND length(m->>'name') BETWEEN 1 AND 80
          AND jsonb_typeof(m->'amount') = 'string' AND length(m->>'amount') <= 40) IS NOT TRUE)
      ELSE false END)
    FROM jsonb_array_elements(p_week) d) END, false)
$$;

CREATE TABLE public.training_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_profile_id uuid NOT NULL REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  trainer text CHECK (length(trainer) BETWEEN 1 AND 60),
  session_time time,
  start_date date NOT NULL,
  weeks smallint NOT NULL CHECK (weeks BETWEEN 1 AND 52),
  end_date date NOT NULL GENERATED ALWAYS AS (date_trunc('week', start_date::timestamp)::date + weeks * 7 - 1) STORED,
  week jsonb NOT NULL CHECK (public.training_week_ok(week)),
  changes jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(changes) = 'object'),
  stopped_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX training_plans_gym ON public.training_plans (gym_profile_id, end_date);
CREATE INDEX training_plans_member ON public.training_plans (member_id);

CREATE TABLE public.training_marks (
  plan_id uuid NOT NULL REFERENCES public.training_plans(id) ON DELETE CASCADE,
  day date NOT NULL,
  done boolean NOT NULL,
  gym_profile_id uuid NOT NULL REFERENCES public.gym_profiles(id) ON DELETE CASCADE,
  marked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, day)
);
CREATE INDEX training_marks_gym ON public.training_marks (gym_profile_id);

ALTER TABLE public.training_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_marks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.training_plans, public.training_marks FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.training_plans, public.training_marks TO authenticated;  -- changes go through the functions below
CREATE POLICY "Gym owners see their training plans" ON public.training_plans FOR SELECT TO authenticated
  USING (gym_profile_id = (SELECT public.current_gym_id()));
CREATE POLICY "Gym owners see their training marks" ON public.training_marks FOR SELECT TO authenticated
  USING (gym_profile_id = (SELECT public.current_gym_id()));

-- Makes a plan, or changes one when p_plan_id is given. A member has one running plan at a time.
CREATE FUNCTION public.save_training_plan(
  p_name text, p_start_date date, p_weeks integer, p_week jsonb, p_member_id uuid DEFAULT NULL, p_plan_id uuid DEFAULT NULL,
  p_trainer text DEFAULT NULL, p_session_time time DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_gym uuid := public.require_active_gym();
  v_member uuid := p_member_id; v_id uuid; v_status text;
  v_name text := btrim(coalesce(p_name, '')); v_trainer text := nullif(btrim(coalesce(p_trainer, '')), '');
BEGIN
  IF p_plan_id IS NOT NULL THEN
    SELECT member_id INTO v_member FROM public.training_plans WHERE id = p_plan_id AND gym_profile_id = v_gym AND stopped_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'TRAINING_NOT_FOUND'; END IF;
  END IF;
  -- The member is locked, so two plans can't be started together.
  SELECT status INTO v_status FROM public.members WHERE id = v_member AND gym_profile_id = v_gym FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MEMBER_NOT_FOUND'; END IF;
  IF p_plan_id IS NULL AND v_status = 'Inactive' THEN RAISE EXCEPTION 'TRAINING_MEMBER_LEFT'; END IF;
  IF length(v_name) NOT BETWEEN 1 AND 60 OR length(v_trainer) > 60 OR p_start_date IS NULL
     OR p_start_date NOT BETWEEN CURRENT_DATE - 366 AND CURRENT_DATE + 366
     OR p_weeks IS NULL OR p_weeks NOT BETWEEN 1 AND 52 OR NOT public.training_week_ok(p_week) THEN
    RAISE EXCEPTION 'TRAINING_INVALID';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(p_week) d WHERE d->>'title' <> '') THEN RAISE EXCEPTION 'TRAINING_EMPTY'; END IF;
  IF EXISTS (SELECT 1 FROM public.training_plans WHERE member_id = v_member AND id IS DISTINCT FROM p_plan_id
             AND stopped_at IS NULL AND end_date >= CURRENT_DATE) THEN
    RAISE EXCEPTION 'TRAINING_RUNNING';
  END IF;

  IF p_plan_id IS NULL THEN
    INSERT INTO public.training_plans (gym_profile_id, member_id, name, trainer, session_time, start_date, weeks, week)
    VALUES (v_gym, v_member, v_name, v_trainer, p_session_time, p_start_date, p_weeks, p_week) RETURNING id INTO v_id;
  ELSE
    UPDATE public.training_plans SET name = v_name, trainer = v_trainer, session_time = p_session_time, start_date = p_start_date,
      weeks = p_weeks, week = p_week, updated_at = now()
    WHERE id = p_plan_id RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END $$;

-- Makes one week different from the others. With no p_week, that week is the same as the others again.
CREATE FUNCTION public.save_training_week(p_plan_id uuid, p_number integer, p_week jsonb DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_gym uuid := public.require_active_gym(); v_weeks integer;
BEGIN
  SELECT weeks INTO v_weeks FROM public.training_plans WHERE id = p_plan_id AND gym_profile_id = v_gym AND stopped_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'TRAINING_NOT_FOUND'; END IF;
  IF p_number IS NULL OR p_number NOT BETWEEN 1 AND v_weeks OR (p_week IS NOT NULL AND NOT public.training_week_ok(p_week)) THEN
    RAISE EXCEPTION 'TRAINING_INVALID';
  END IF;
  UPDATE public.training_plans SET updated_at = now(),
    changes = CASE WHEN p_week IS NULL THEN changes - p_number::text ELSE changes || jsonb_build_object(p_number::text, p_week) END
  WHERE id = p_plan_id;
END $$;

-- Done, missed, or with no p_done, not marked. Only for a day of the plan that has come.
CREATE FUNCTION public.mark_training(p_plan_id uuid, p_day date, p_done boolean DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_gym uuid := public.require_active_gym(); v_start date; v_end date;
BEGIN
  SELECT start_date, end_date INTO v_start, v_end FROM public.training_plans WHERE id = p_plan_id AND gym_profile_id = v_gym;
  IF NOT FOUND THEN RAISE EXCEPTION 'TRAINING_NOT_FOUND'; END IF;
  IF p_day IS NULL OR p_day NOT BETWEEN v_start AND least(v_end, CURRENT_DATE) THEN RAISE EXCEPTION 'TRAINING_DAY'; END IF;
  IF p_done IS NULL THEN
    DELETE FROM public.training_marks WHERE plan_id = p_plan_id AND day = p_day;
  ELSE
    INSERT INTO public.training_marks (plan_id, day, done, gym_profile_id) VALUES (p_plan_id, p_day, p_done, v_gym)
    ON CONFLICT (plan_id, day) DO UPDATE SET done = excluded.done, marked_at = now();
  END IF;
END $$;

-- Ends a plan early. What was marked is kept.
CREATE FUNCTION public.stop_training(p_plan_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_gym uuid := public.require_active_gym();
BEGIN
  UPDATE public.training_plans SET stopped_at = now(), updated_at = now()
  WHERE id = p_plan_id AND gym_profile_id = v_gym AND stopped_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'TRAINING_NOT_FOUND'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.training_week_ok(jsonb), public.save_training_plan(text, date, integer, jsonb, uuid, uuid, text, time),
  public.save_training_week(uuid, integer, jsonb), public.mark_training(uuid, date, boolean), public.stop_training(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_training_plan(text, date, integer, jsonb, uuid, uuid, text, time),
  public.save_training_week(uuid, integer, jsonb), public.mark_training(uuid, date, boolean), public.stop_training(uuid) TO authenticated;

COMMIT;
