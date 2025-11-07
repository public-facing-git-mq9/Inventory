-- Fix RLS policies for inventory_items to allow authenticated inserts
-- The obfuscated_owner is set AFTER insert, so we can't check it during INSERT
DROP POLICY IF EXISTS "Users can insert own obfuscated items" ON public.inventory_items;

-- Allow authenticated users to insert (ownership will be set immediately after)
CREATE POLICY "Authenticated users can insert items" 
ON public.inventory_items 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- Fix RLS policies for focus_metrics to allow authenticated inserts
DROP POLICY IF EXISTS "Authenticated users can insert own metrics" ON public.focus_metrics;

-- Allow authenticated users to insert metrics (ownership will be set immediately)
CREATE POLICY "Authenticated users can insert metrics" 
ON public.focus_metrics 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);