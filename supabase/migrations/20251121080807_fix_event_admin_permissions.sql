/*
  # Fix Event Admin Permissions
  
  1. Summary
    - Ensure RLS policies properly check admin status
    - Add helper function to check if user is admin
    - Update event creation and live streaming policies
  
  2. Changes
    - Create is_event_admin() helper function
    - Verify all admin-only operations are protected
    - Add indexes for performance
  
  3. Security
    - Only admins can create events
    - Only admins can start/end live events
    - Only admins can update/delete events
*/

-- Create helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_event_admin(check_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM event_admins
    WHERE user_id = check_user_id
  );
$$;

-- Create helper function to check if current user is admin
CREATE OR REPLACE FUNCTION is_current_user_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM event_admins
    WHERE user_id = auth.uid()
  );
$$;

-- Ensure the INSERT policy is correct
DROP POLICY IF EXISTS "Only admins can create events" ON events;
CREATE POLICY "Only admins can create events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND is_current_user_admin()
  );

-- Ensure UPDATE policy is correct
DROP POLICY IF EXISTS "Only admins can update events" ON events;
CREATE POLICY "Only admins can update events"
  ON events FOR UPDATE
  TO authenticated
  USING (is_current_user_admin())
  WITH CHECK (is_current_user_admin());

-- Ensure DELETE policy is correct
DROP POLICY IF EXISTS "Only admins can delete events" ON events;
CREATE POLICY "Only admins can delete events"
  ON events FOR DELETE
  TO authenticated
  USING (is_current_user_admin());

-- Add index for faster admin lookups
CREATE INDEX IF NOT EXISTS idx_event_admins_user_id ON event_admins(user_id);

-- Grant execute permissions on helper functions
GRANT EXECUTE ON FUNCTION is_event_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION is_current_user_admin() TO authenticated;
