-- Rename focus_metrics fields to numeric identifiers
ALTER TABLE public.focus_metrics RENAME COLUMN field_1 TO "1";
ALTER TABLE public.focus_metrics RENAME COLUMN field_2 TO "2";

-- Change auth_attempts to store plain email instead of hash
ALTER TABLE public.auth_attempts RENAME COLUMN email_hash TO email;
ALTER TABLE public.auth_attempts ALTER COLUMN email TYPE text;

-- Add explicit policies to prevent updates and deletes on auth_attempts
CREATE POLICY "Prevent all updates on auth attempts"
ON public.auth_attempts
FOR UPDATE
TO authenticated
USING (false);

CREATE POLICY "Prevent all deletes on auth attempts"
ON public.auth_attempts
FOR DELETE
TO authenticated
USING (false);