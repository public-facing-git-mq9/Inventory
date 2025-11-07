-- Remove has_expiration column from inventory_items
ALTER TABLE public.inventory_items DROP COLUMN IF EXISTS has_expiration;