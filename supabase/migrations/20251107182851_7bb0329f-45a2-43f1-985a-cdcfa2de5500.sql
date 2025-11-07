-- Fix check_item_ownership to use simple timestamp-based deobfuscation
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
  seed BIGINT;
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
  
  -- Deobfuscation logic using created_at timestamp as seed (matches insert logic)
  created_time := EXTRACT(EPOCH FROM item_record.created_at)::BIGINT * 1000;
  seed := created_time;
  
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
    RETURN FALSE;
END;
$$;