-- Add geolocation columns to login_history
ALTER TABLE public.login_history ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE public.login_history ADD COLUMN IF NOT EXISTS city TEXT;
