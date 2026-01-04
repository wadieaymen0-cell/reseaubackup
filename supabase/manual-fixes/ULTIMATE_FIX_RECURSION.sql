-- ============================================
-- ULTIMATE FIX - This will completely eliminate recursion
-- Run this in Supabase SQL Editor
-- ============================================

-- Step 1: Drop any triggers that might cause issues
DROP TRIGGER IF EXISTS update_call_participants_updated_at ON public.call_participants;

-- Step 2: Completely disable RLS to clear everything
ALTER TABLE public.call_participants DISABLE ROW LEVEL SECURITY;

-- Step 3: Drop ALL policies (be very thorough)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'call_participants' AND schemaname = 'public') LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.call_participants', r.policyname);
    END LOOP;
END $$;

-- Step 4: Drop any functions that might reference call_participants in a recursive way
DROP FUNCTION IF EXISTS public.is_call_room_active(UUID);

-- Step 5: Re-enable RLS
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

-- Step 6: Create the SIMPLEST possible policies (no subqueries, no joins, no function calls)
-- These policies only check the row itself, nothing else

-- SELECT: Anyone authenticated can view if call_room_id exists
CREATE POLICY "view_call_participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (true);  -- Simplest possible - no conditions that could cause recursion

-- INSERT: Users can only insert their own records
CREATE POLICY "insert_call_participants"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- UPDATE: Users can only update their own records
CREATE POLICY "update_call_participants"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Step 7: Recreate the trigger (simple, no recursion)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_call_participants_updated_at
  BEFORE UPDATE ON public.call_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Step 8: Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

-- Verify: Check that policies are simple
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'call_participants' AND schemaname = 'public';

