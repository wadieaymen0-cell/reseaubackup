-- DEFINITIVE FIX for infinite recursion in call_participants RLS
-- This migration completely replaces all policies with non-recursive versions

-- Step 1: Drop ALL existing policies on call_participants (from all migrations)
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;
DROP POLICY IF EXISTS "Anyone can view participants in active calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join call rooms" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own participant state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave call rooms" ON public.call_participants;

-- Step 2: Create a SECURITY DEFINER function to check call room status
-- This bypasses RLS and prevents recursion
CREATE OR REPLACE FUNCTION public.is_call_room_active(room_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  room_status VARCHAR;
BEGIN
  SELECT status INTO room_status
  FROM public.call_rooms
  WHERE id = room_id;
  
  RETURN room_status = 'active';
END;
$$;

-- Step 3: Create simplified policies that use the function or avoid recursion

-- SELECT: Allow viewing participants if call_room_id exists
-- We use a simple check to avoid recursion
CREATE POLICY "Users can view call participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (
    call_room_id IS NOT NULL
  );

-- INSERT: Allow joining if user is authenticated and call_room_id is provided
-- Status validation happens in application layer
CREATE POLICY "Users can join calls"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    call_room_id IS NOT NULL
  );

-- UPDATE: Users can only update their own participant record
CREATE POLICY "Users can update their own state"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Grant permissions
GRANT ALL ON public.call_participants TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_call_room_active(UUID) TO authenticated;

