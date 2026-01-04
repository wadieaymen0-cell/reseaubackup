-- ============================================
-- FINAL FIX - Run this if error still persists
-- ============================================

-- Step 1: Completely disable RLS temporarily to clear any cached policies
ALTER TABLE public.call_participants DISABLE ROW LEVEL SECURITY;

-- Step 2: Drop ALL policies (including any we might have missed)
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;
DROP POLICY IF EXISTS "Anyone can view participants in active calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join call rooms" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own participant state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave call rooms" ON public.call_participants;

-- Step 3: Re-enable RLS
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

-- Step 4: Create simple, non-recursive policies
CREATE POLICY "Users can view call participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (call_room_id IS NOT NULL);

CREATE POLICY "Users can join calls"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    call_room_id IS NOT NULL
  );

CREATE POLICY "Users can update their own state"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

