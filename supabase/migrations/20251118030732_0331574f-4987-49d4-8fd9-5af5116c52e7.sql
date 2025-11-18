-- Rename fraud_telemetry column to user_info in auth_attempts table
ALTER TABLE public.auth_attempts 
RENAME COLUMN fraud_telemetry TO user_info;