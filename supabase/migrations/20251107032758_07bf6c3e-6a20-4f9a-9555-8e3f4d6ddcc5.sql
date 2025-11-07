-- Fix the handle_new_user function with proper type conversion
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  email_hash_value text;
BEGIN
  -- Hash the email using convert_to for proper bytea conversion
  email_hash_value := encode(digest(convert_to(new.email, 'UTF8'), 'sha256'), 'hex');
  
  INSERT INTO public.profiles (id, email_hash)
  VALUES (new.id, email_hash_value);
  RETURN new;
END;
$function$;