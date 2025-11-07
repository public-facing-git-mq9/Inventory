-- Option 2: Encrypted User Reference Solution
-- Add obfuscated_owner column to inventory_items
ALTER TABLE public.inventory_items 
ADD COLUMN obfuscated_owner TEXT;

-- Create security definer function to check ownership via deobfuscation
CREATE OR REPLACE FUNCTION public.check_item_ownership(
  _item_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  item_record RECORD;
  created_time BIGINT;
  updated_time BIGINT;
  seed BIGINT;
  decoded_text TEXT;
  result_id TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get the item record
  SELECT obfuscated_owner, created_at, updated_at 
  INTO item_record
  FROM public.inventory_items 
  WHERE id = _item_id;
  
  -- If no obfuscated_owner, deny access (legacy data)
  IF item_record.obfuscated_owner IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Deobfuscation logic (mirrors TypeScript obfuscation.ts)
  created_time := EXTRACT(EPOCH FROM item_record.created_at)::BIGINT * 1000;
  updated_time := EXTRACT(EPOCH FROM item_record.updated_at)::BIGINT * 1000;
  seed := created_time # updated_time;  -- XOR operation
  
  -- Base64 decode
  decoded_text := convert_from(decode(item_record.obfuscated_owner, 'base64'), 'UTF8');
  
  -- Reverse the obfuscation
  result_id := '';
  FOR i IN 1..length(decoded_text) LOOP
    char_code := ascii(substring(decoded_text from i for 1));
    bit_offset := (seed >> (((i - 1) % 16)))::INT & 255;
    result_id := result_id || chr(char_code # bit_offset);
  END LOOP;
  
  -- Check if deobfuscated ID matches current user
  RETURN result_id = auth.uid()::TEXT;
EXCEPTION
  WHEN OTHERS THEN
    -- If deobfuscation fails, deny access
    RETURN FALSE;
END;
$$;

-- Drop overly permissive RLS policies
DROP POLICY IF EXISTS "Anyone can view items with batch_id" ON public.inventory_items;
DROP POLICY IF EXISTS "Anyone can insert items with batch_id" ON public.inventory_items;
DROP POLICY IF EXISTS "Anyone can update items with batch_id" ON public.inventory_items;
DROP POLICY IF EXISTS "Anyone can delete items with batch_id" ON public.inventory_items;

-- Create secure RLS policies using deobfuscation
CREATE POLICY "Users can view own obfuscated items" 
ON public.inventory_items 
FOR SELECT 
USING (public.check_item_ownership(id));

CREATE POLICY "Users can insert own obfuscated items" 
ON public.inventory_items 
FOR INSERT 
WITH CHECK (public.check_item_ownership(id));

CREATE POLICY "Users can update own obfuscated items" 
ON public.inventory_items 
FOR UPDATE 
USING (public.check_item_ownership(id));

CREATE POLICY "Users can delete own obfuscated items" 
ON public.inventory_items 
FOR DELETE 
USING (public.check_item_ownership(id));

-- Fix auth_attempts table - add service role policy
CREATE POLICY "Service role can insert auth attempts" 
ON public.auth_attempts 
FOR INSERT 
TO service_role
WITH CHECK (true);