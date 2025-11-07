-- Remove user_id column and related constraints from focus_metrics
DROP POLICY IF EXISTS "Users can insert own metrics" ON public.focus_metrics;
DROP POLICY IF EXISTS "Users can view own metrics" ON public.focus_metrics;

-- Drop the foreign key constraint
ALTER TABLE public.focus_metrics DROP CONSTRAINT IF EXISTS focus_metrics_user_id_fkey;

-- Drop the user_id column
ALTER TABLE public.focus_metrics DROP COLUMN IF EXISTS user_id;

-- Create new RLS policies without user_id
CREATE POLICY "Anyone can insert metrics"
ON public.focus_metrics
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Anyone can view metrics"
ON public.focus_metrics
FOR SELECT
TO authenticated
USING (true);