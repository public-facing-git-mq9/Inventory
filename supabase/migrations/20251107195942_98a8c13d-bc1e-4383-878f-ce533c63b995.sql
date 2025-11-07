-- Add IV columns for expiry date encryption
ALTER TABLE public.inventory_items 
ADD COLUMN IF NOT EXISTS expiry_date_iv text,
ADD COLUMN IF NOT EXISTS expiry_date_password_iv text;