-- Fix 1: Enable RLS on auth_attempts table
-- This table contains sensitive authentication logs and should not be publicly accessible
ALTER TABLE auth_attempts ENABLE ROW LEVEL SECURITY;

-- No public policies are added - this table should only be accessible to system functions/admin
-- If user access is needed in the future, create a SECURITY DEFINER function

-- Fix 2: Add SELECT policy for focus_metrics so users can read their own data
CREATE POLICY "Users can view own metrics"
ON focus_metrics
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Fix 3: Add password_iv column to inventory_items for password-based encryption layer
ALTER TABLE inventory_items
ADD COLUMN password_iv text;

-- Also add password_iv for location encryption
ALTER TABLE inventory_items  
ADD COLUMN location_password_iv text;