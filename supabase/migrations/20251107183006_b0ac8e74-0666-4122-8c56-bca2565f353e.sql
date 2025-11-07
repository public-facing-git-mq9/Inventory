-- Create function to set obfuscated_owner automatically after insert
CREATE OR REPLACE FUNCTION public.set_obfuscated_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  created_time BIGINT;
  seed BIGINT;
  obfuscated TEXT;
  user_id_text TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get user ID as text
  user_id_text := auth.uid()::TEXT;
  
  -- Use created_at timestamp as seed
  created_time := EXTRACT(EPOCH FROM NEW.created_at)::BIGINT * 1000;
  seed := created_time;
  
  -- Obfuscate user ID
  obfuscated := '';
  FOR i IN 1..length(user_id_text) LOOP
    char_code := ascii(substring(user_id_text from i for 1));
    bit_offset := (seed >> (((i - 1) % 16)))::INT & 255;
    obfuscated := obfuscated || chr(char_code # bit_offset);
  END LOOP;
  
  -- Base64 encode
  NEW.obfuscated_owner := encode(convert_to(obfuscated, 'UTF8'), 'base64');
  
  RETURN NEW;
END;
$$;

-- Create trigger to automatically set obfuscated_owner on insert
DROP TRIGGER IF EXISTS set_obfuscated_owner_trigger ON public.inventory_items;
CREATE TRIGGER set_obfuscated_owner_trigger
  BEFORE INSERT ON public.inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_obfuscated_owner();

-- Create similar trigger for focus_metrics
DROP TRIGGER IF EXISTS set_obfuscated_owner_trigger ON public.focus_metrics;
CREATE TRIGGER set_obfuscated_owner_trigger
  BEFORE INSERT ON public.focus_metrics
  FOR EACH ROW
  EXECUTE FUNCTION public.set_obfuscated_owner();