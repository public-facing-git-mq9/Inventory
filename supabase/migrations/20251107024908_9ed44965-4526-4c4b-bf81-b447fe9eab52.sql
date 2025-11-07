-- Update auth_attempts table to use email_hash instead of email
-- First, drop ip_hash column
ALTER TABLE auth_attempts DROP COLUMN IF EXISTS ip_hash;

-- Add email_hash column as nullable first
ALTER TABLE auth_attempts ADD COLUMN IF NOT EXISTS email_hash text;

-- Update existing rows with hashed emails
UPDATE auth_attempts 
SET email_hash = encode(digest(email, 'sha256'), 'hex')
WHERE email IS NOT NULL AND email_hash IS NULL;

-- Now make email_hash NOT NULL
ALTER TABLE auth_attempts ALTER COLUMN email_hash SET NOT NULL;

-- Drop the old email column
ALTER TABLE auth_attempts DROP COLUMN IF EXISTS email;

-- Update profiles table to use email_hash instead of plain email
-- Add email_hash column as nullable first
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email_hash text;

-- Update existing rows with hashed emails  
UPDATE profiles
SET email_hash = encode(digest(email, 'sha256'), 'hex')
WHERE email IS NOT NULL AND email_hash IS NULL;

-- Now make email_hash NOT NULL
ALTER TABLE profiles ALTER COLUMN email_hash SET NOT NULL;

-- Drop the old email column
ALTER TABLE profiles DROP COLUMN IF EXISTS email;

-- Update the trigger function to use email hash
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  email_hash_value text;
BEGIN
  -- Hash the email
  email_hash_value := encode(digest(new.email, 'sha256'), 'hex');
  
  INSERT INTO public.profiles (id, email_hash)
  VALUES (new.id, email_hash_value);
  RETURN new;
END;
$function$;