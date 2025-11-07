-- Update focus_metrics table structure
-- Remove page column
ALTER TABLE public.focus_metrics 
DROP COLUMN page;

-- Rename fields to numbered fields based on order
ALTER TABLE public.focus_metrics 
RENAME COLUMN from_field TO field_1;

ALTER TABLE public.focus_metrics 
RENAME COLUMN to_field TO field_2;

-- Add obfuscated_owner column for privacy-preserving user tracking
ALTER TABLE public.focus_metrics 
ADD COLUMN obfuscated_owner TEXT;

-- Add encrypted session_id and IV columns
ALTER TABLE public.focus_metrics 
ADD COLUMN encrypted_session_id TEXT,
ADD COLUMN session_iv TEXT;

-- Drop old session_id column after adding encrypted version
ALTER TABLE public.focus_metrics 
DROP COLUMN session_id;

-- Drop old permissive RLS policies
DROP POLICY IF EXISTS "Anyone can insert metrics" ON public.focus_metrics;
DROP POLICY IF EXISTS "Anyone can view metrics" ON public.focus_metrics;

-- Create security definer function to check metric ownership via deobfuscation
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
  created_time BIGINT;
  seed BIGINT;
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
  
  -- Deobfuscation logic using timestamp as seed
  created_time := EXTRACT(EPOCH FROM metric_record.timestamp)::BIGINT * 1000;
  seed := created_time;
  
  -- Base64 decode
  decoded_text := convert_from(decode(metric_record.obfuscated_owner, 'base64'), 'UTF8');
  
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

-- Create new authenticated RLS policies
CREATE POLICY "Authenticated users can insert own metrics" 
ON public.focus_metrics 
FOR INSERT 
TO authenticated
WITH CHECK (public.check_metric_ownership(id));

CREATE POLICY "Users can view own metrics" 
ON public.focus_metrics 
FOR SELECT 
TO authenticated
USING (public.check_metric_ownership(id));