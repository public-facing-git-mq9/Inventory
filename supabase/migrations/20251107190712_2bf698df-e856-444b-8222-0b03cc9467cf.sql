-- Drop existing behavioral_profiles table and related policies/functions
DROP POLICY IF EXISTS "Users can view own behavioral profile" ON public.behavioral_profiles;
DROP POLICY IF EXISTS "Users can update own behavioral profile" ON public.behavioral_profiles;
DROP POLICY IF EXISTS "Authenticated users can insert profiles" ON public.behavioral_profiles;
DROP FUNCTION IF EXISTS public.check_profile_ownership(uuid);
DROP TABLE IF EXISTS public.behavioral_profiles;

-- Create aggregate baseline behavior table (singleton)
CREATE TABLE public.baseline_behavior (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  last_updated timestamp with time zone NOT NULL DEFAULT now(),
  mean_focus_duration numeric NOT NULL,
  std_dev_focus_duration numeric NOT NULL,
  field_transition_patterns jsonb NOT NULL DEFAULT '{}'::jsonb,
  sample_size integer NOT NULL DEFAULT 0,
  last_metric_count integer NOT NULL DEFAULT 0,
  CONSTRAINT singleton_baseline CHECK (id = '00000000-0000-0000-0000-000000000000'::uuid)
);

-- Enable RLS but allow reads to authenticated users
ALTER TABLE public.baseline_behavior ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read the baseline
CREATE POLICY "Authenticated users can view baseline"
ON public.baseline_behavior
FOR SELECT
TO authenticated
USING (true);

-- Only service role can update (via edge functions)
CREATE POLICY "Service role can update baseline"
ON public.baseline_behavior
FOR UPDATE
TO service_role
USING (true);

-- Only service role can insert (via edge functions)
CREATE POLICY "Service role can insert baseline"
ON public.baseline_behavior
FOR INSERT
TO service_role
WITH CHECK (true);

-- Initialize baseline with first calculation from existing focus_metrics
INSERT INTO public.baseline_behavior (
  id,
  mean_focus_duration,
  std_dev_focus_duration,
  field_transition_patterns,
  sample_size,
  last_metric_count
)
SELECT
  '00000000-0000-0000-0000-000000000000'::uuid,
  COALESCE(AVG(focus_duration_ms), 0),
  COALESCE(STDDEV(focus_duration_ms), 0),
  '{}'::jsonb,
  COUNT(*),
  COUNT(*)
FROM public.focus_metrics
ON CONFLICT (id) DO NOTHING;