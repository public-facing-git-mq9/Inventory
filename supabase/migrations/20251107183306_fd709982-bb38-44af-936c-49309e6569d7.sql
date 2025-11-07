-- Fix trigger to use NOW() instead of NEW.created_at and handle integer overflow
CREATE OR REPLACE FUNCTION public.set_obfuscated_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  created_time NUMERIC;
  seed NUMERIC;
  obfuscated TEXT;
  user_id_text TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get user ID as text
  user_id_text := auth.uid()::TEXT;
  
  -- Use NOW() for timestamp (NEW.created_at not set yet in BEFORE trigger)
  -- Use NUMERIC to avoid integer overflow
  created_time := EXTRACT(EPOCH FROM NOW()) * 1000;
  seed := created_time;
  
  -- Obfuscate user ID
  obfuscated := '';
  FOR i IN 1..length(user_id_text) LOOP
    char_code := ascii(substring(user_id_text from i for 1));
    -- Use modulo to keep values in safe range
    bit_offset := ((seed::BIGINT >> ((i - 1) % 16)) & 255)::INT;
    obfuscated := obfuscated || chr(char_code # bit_offset);
  END LOOP;
  
  -- Base64 encode
  NEW.obfuscated_owner := encode(convert_to(obfuscated, 'UTF8'), 'base64');
  
  RETURN NEW;
END;
$$;

-- Also update check_item_ownership to match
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
  created_time NUMERIC;
  seed NUMERIC;
  decoded_text TEXT;
  result_id TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get the item record
  SELECT obfuscated_owner, created_at 
  INTO item_record
  FROM public.inventory_items 
  WHERE id = _item_id;
  
  -- If no obfuscated_owner, deny access
  IF item_record.obfuscated_owner IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Deobfuscation logic using created_at timestamp as seed
  created_time := EXTRACT(EPOCH FROM item_record.created_at) * 1000;
  seed := created_time;
  
  -- Base64 decode
  decoded_text := convert_from(decode(item_record.obfuscated_owner, 'base64'), 'UTF8');
  
  -- Reverse the obfuscation
  result_id := '';
  FOR i IN 1..length(decoded_text) LOOP
    char_code := ascii(substring(decoded_text from i for 1));
    bit_offset := ((seed::BIGINT >> ((i - 1) % 16)) & 255)::INT;
    result_id := result_id || chr(char_code # bit_offset);
  END LOOP;
  
  -- Check if deobfuscated ID matches current user
  RETURN result_id = auth.uid()::TEXT;
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;

-- Same fix for focus_metrics check function
CREATE OR REPLACE FUNCTION public.check_metric_ownership(
  _metric_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  metric_record RECORD;
  created_time NUMERIC;
  seed NUMERIC;
  decoded_text TEXT;
  result_id TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get the metric record
  SELECT obfuscated_owner, timestamp 
  INTO metric_record
  FROM public.focus_metrics 
  WHERE id = _metric_id;
  
  -- If no obfuscated_owner, deny access
  IF metric_record.obfuscated_owner IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Deobfuscation logic using timestamp
  created_time := EXTRACT(EPOCH FROM metric_record.timestamp) * 1000;
  seed := created_time;
  
  -- Base64 decode
  decoded_text := convert_from(decode(metric_record.obfuscated_owner, 'base64'), 'UTF8');
  
  -- Reverse the obfuscation
  result_id := '';
  FOR i IN 1..length(decoded_text) LOOP
    char_code := ascii(substring(decoded_text from i for 1));
    bit_offset := ((seed::BIGINT >> ((i - 1) % 16)) & 255)::INT;
    result_id := result_id || chr(char_code # bit_offset);
  END LOOP;
  
  -- Check if deobfuscated ID matches current user
  RETURN result_id = auth.uid()::TEXT;
EXCEPTION
  WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;