-- Create login_history table
CREATE TABLE IF NOT EXISTS public.login_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address TEXT,
    user_agent TEXT,
    logged_in_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;

-- Policy: Users can insert their own login history
CREATE POLICY "Users can insert their own login history" 
    ON public.login_history 
    FOR INSERT 
    WITH CHECK (auth.uid() = user_id);

-- Policy: Admins can view all login history
-- Assuming we have a way to identify admins, or for now, allow users to view their own?
-- Let's stick to a simpler policy first: Users can view their own, and we might need a separate admin check or just rely on RLS if we had a clear admin role in auth.users metadata.
-- For now, let's allow users to view their own history.
CREATE POLICY "Users can view their own login history"
    ON public.login_history
    FOR SELECT
    USING (auth.uid() = user_id);

-- If we have a 'team_members' table with roles, we could use that, but RLS on auth.users is safer/direct.
-- Ideally, we'd have a function `is_admin()` but we'll keep it simple for now.
