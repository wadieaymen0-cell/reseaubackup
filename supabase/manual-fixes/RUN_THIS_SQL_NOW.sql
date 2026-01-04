-- ============================================
-- FIX INFINITE RECURSION ERROR
-- Copy and paste this entire SQL into Supabase SQL Editor
-- ============================================

-- Drop existing policies that cause recursion
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;

-- Simplified SELECT policy: Allow viewing participants if they're in a call room
-- We don't check call_rooms.status here to avoid recursion
-- Instead, we just check that call_room_id exists (not null)
CREATE POLICY "Users can view call participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (
    call_room_id IS NOT NULL
  );

-- INSERT policy: Allow joining if user is authenticated and call_room_id is provided
-- We'll validate the call_room status in the application layer
CREATE POLICY "Users can join calls"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    call_room_id IS NOT NULL
  );

-- UPDATE policy: Users can only update their own participant record
CREATE POLICY "Users can update their own state"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

