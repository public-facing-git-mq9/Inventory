-- Fix digest function by adding extensions schema to search_path
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public', 'extensions'
AS $function$
DECLARE
  email_hash_value text;
BEGIN
  -- Hash the email with explicit type casting for both parameters
  email_hash_value := encode(digest(convert_to(new.email, 'UTF8'), 'sha256'::text), 'hex');
  
  INSERT INTO public.profiles (id, email_hash)
  VALUES (new.id, email_hash_value);
  RETURN new;
END;
$function$;