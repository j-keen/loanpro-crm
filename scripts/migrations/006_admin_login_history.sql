-- Policy: Admins can view all login history
-- This checks if the current user exists in team_members with role 'Admin'
CREATE POLICY "Admins can view all login history"
    ON public.login_history
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.team_members
            WHERE auth_user_id = auth.uid()
            AND role = 'Admin'
        )
    );
