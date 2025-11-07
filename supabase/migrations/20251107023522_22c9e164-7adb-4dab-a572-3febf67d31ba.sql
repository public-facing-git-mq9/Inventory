-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum for item categories
CREATE TYPE item_category AS ENUM (
  'Produce',
  'Meat', 
  'Canned/Jarred',
  'Pasta/Sauce',
  'International',
  'Dry Goods',
  'Snacks',
  'Frozen',
  'Dairy/Eggs',
  'Bakery',
  'Cleaning',
  'Other'
);

-- Profiles table for user data
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- Trigger to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (new.id, new.email);
  RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Encrypted inventory items table
CREATE TABLE public.inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  
  -- Encrypted fields (stored as base64 strings)
  encrypted_data TEXT NOT NULL, -- Contains: item_name, amount, category
  encryption_iv TEXT NOT NULL, -- Initialization vector for decryption
  
  -- Metadata (unencrypted for querying)
  obtained BOOLEAN NOT NULL DEFAULT FALSE,
  crossed_out BOOLEAN NOT NULL DEFAULT FALSE,
  
  -- Storage info (encrypted separately)
  encrypted_location TEXT,
  location_iv TEXT,
  has_expiration BOOLEAN DEFAULT FALSE,
  expiry_date DATE,
  stock_level SMALLINT CHECK (stock_level IN (0, 1)), -- 0=low, 1=full
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own items"
  ON public.inventory_items FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own items"
  ON public.inventory_items FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own items"
  ON public.inventory_items FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own items"
  ON public.inventory_items FOR DELETE
  USING (auth.uid() = user_id);

-- Focus metrics table (UNENCRYPTED for analytics)
CREATE TABLE public.focus_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  
  -- Focus tracking
  from_field TEXT NOT NULL, -- e.g., 'item_name', 'amount', 'category'
  to_field TEXT NOT NULL,
  focus_duration_ms INTEGER NOT NULL,
  
  -- Page context
  page TEXT NOT NULL, -- 'capture' or 'storing'
  
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.focus_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own metrics"
  ON public.focus_metrics FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Auth attempts tracking for fraud detection
CREATE TABLE public.auth_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL,
  attempt_type TEXT NOT NULL, -- 'login', 'signup'
  success BOOLEAN NOT NULL,
  ip_hash TEXT, -- SHA-256 hash of IP, not actual IP
  
  -- Fraud telemetry (only collected after 3+ failures)
  fraud_telemetry JSONB, -- Contains: country, region, city, timezone (from ipapi)
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- No RLS on auth_attempts - managed by edge function
-- Create index for fraud detection queries
CREATE INDEX idx_auth_attempts_email_created ON public.auth_attempts(email, created_at DESC);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();