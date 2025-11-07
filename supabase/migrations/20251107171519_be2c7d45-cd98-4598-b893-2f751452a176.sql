-- First, drop all RLS policies
DROP POLICY IF EXISTS "Users can view own items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can insert own items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can update own items" ON public.inventory_items;
DROP POLICY IF EXISTS "Users can delete own items" ON public.inventory_items;

-- Now we can safely drop the user_id column
ALTER TABLE public.inventory_items DROP COLUMN user_id;

-- Add batch_id column
ALTER TABLE public.inventory_items ADD COLUMN batch_id TEXT NOT NULL DEFAULT '';

-- Create new RLS policies for batch-based access
CREATE POLICY "Anyone can view items with batch_id"
ON public.inventory_items
FOR SELECT
USING (true);

CREATE POLICY "Anyone can insert items with batch_id"
ON public.inventory_items
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Anyone can update items with batch_id"
ON public.inventory_items
FOR UPDATE
USING (true);

CREATE POLICY "Anyone can delete items with batch_id"
ON public.inventory_items
FOR DELETE
USING (true);