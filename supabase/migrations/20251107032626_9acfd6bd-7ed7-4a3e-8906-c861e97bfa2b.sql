-- Enable pgcrypto extension for digest function
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Fix the handle_new_user function to properly hash emails
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  email_hash_value text;
BEGIN
  -- Hash the email using pgcrypto
  email_hash_value := encode(digest(new.email::bytea, 'sha256'), 'hex');
  
  INSERT INTO public.profiles (id, email_hash)
  VALUES (new.id, email_hash_value);
  RETURN new;
END;
$function$;