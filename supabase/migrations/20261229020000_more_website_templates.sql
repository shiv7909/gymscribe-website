-- Three more looks for gym websites: Steel, Plate and Bell.
ALTER TABLE public.gym_websites DROP CONSTRAINT gym_websites_template_check;
ALTER TABLE public.gym_websites ADD CONSTRAINT gym_websites_template_check
  CHECK (template IN ('iron', 'steel', 'plate', 'bell', 'titan', 'pulse', 'rope', 'bloom'));
