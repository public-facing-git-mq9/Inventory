-- Change expiry_date column to text to store encrypted dates
ALTER TABLE public.inventory_items 
ALTER COLUMN expiry_date TYPE text USING expiry_date::text;