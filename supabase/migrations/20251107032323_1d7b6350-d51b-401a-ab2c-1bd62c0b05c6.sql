-- Add session_id to auth_attempts for fraud detection
ALTER TABLE public.auth_attempts 
ADD COLUMN IF NOT EXISTS session_id uuid;

-- Add index for session_id queries
CREATE INDEX IF NOT EXISTS idx_auth_attempts_session_id 
ON public.auth_attempts(session_id);