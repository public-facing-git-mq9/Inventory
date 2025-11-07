-- Create behavioral profiles table to store statistical analysis
CREATE TABLE public.behavioral_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  obfuscated_owner text,
  mean_focus_duration numeric NOT NULL,
  std_dev_focus_duration numeric NOT NULL,
  field_transition_patterns jsonb NOT NULL DEFAULT '{}',
  sample_size integer NOT NULL DEFAULT 0,
  last_updated timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.behavioral_profiles ENABLE ROW LEVEL SECURITY;

-- Trigger to set obfuscated owner on insert
CREATE TRIGGER set_behavioral_profile_owner
BEFORE INSERT ON public.behavioral_profiles
FOR EACH ROW
EXECUTE FUNCTION public.set_obfuscated_owner();

-- Function to check behavioral profile ownership
CREATE OR REPLACE FUNCTION public.check_profile_ownership(_profile_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  profile_record RECORD;
  created_time NUMERIC;
  seed NUMERIC;
  decoded_text TEXT;
  result_id TEXT;
  i INT;
  char_code INT;
  bit_offset INT;
BEGIN
  -- Get the profile record
  SELECT obfuscated_owner, created_at 
  INTO profile_record
  FROM public.behavioral_profiles 
  WHERE id = _profile_id;
  
  -- If no obfuscated_owner, deny access
  IF profile_record.obfuscated_owner IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Deobfuscation logic using created_at timestamp as seed
  created_time := EXTRACT(EPOCH FROM profile_record.created_at) * 1000;
  seed := created_time;
  
  -- Base64 decode
  decoded_text := convert_from(decode(profile_record.obfuscated_owner, 'base64'), 'UTF8');
  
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

-- RLS policies for behavioral_profiles
CREATE POLICY "Authenticated users can insert profiles"
ON public.behavioral_profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can view own behavioral profile"
ON public.behavioral_profiles
FOR SELECT
TO authenticated
USING (check_profile_ownership(id));

CREATE POLICY "Users can update own behavioral profile"
ON public.behavioral_profiles
FOR UPDATE
TO authenticated
USING (check_profile_ownership(id));

-- Add index for faster lookups
CREATE INDEX idx_behavioral_profiles_obfuscated_owner ON public.behavioral_profiles(obfuscated_owner);