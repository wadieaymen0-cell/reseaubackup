-- COMPLETE FIX: Make call_participants work with both call_id and call_room_id
-- This fixes the call_type NOT NULL constraint and adds missing columns

-- Step 1: Make call_type nullable (if it exists and is NOT NULL)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_type'
    AND is_nullable = 'NO'
  ) THEN
    -- Make call_type nullable so it's optional for event calls
    ALTER TABLE public.call_participants 
    ALTER COLUMN call_type DROP NOT NULL;
    
    RAISE NOTICE 'Made call_type column nullable';
  END IF;
END $$;

-- Step 2: Add call_room_id column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_room_id'
  ) THEN
    IF EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'call_rooms'
    ) THEN
      ALTER TABLE public.call_participants 
      ADD COLUMN call_room_id UUID REFERENCES public.call_rooms(id) ON DELETE CASCADE;
      RAISE NOTICE 'Added call_room_id column';
    ELSE
      RAISE EXCEPTION 'call_rooms table does not exist. Run call_rooms migration first.';
    END IF;
  END IF;
END $$;

-- Step 3: Add missing columns for event calls
DO $$
BEGIN
  -- Add hand_raised
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'hand_raised'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN hand_raised BOOLEAN NOT NULL DEFAULT false;
    RAISE NOTICE 'Added hand_raised column';
  END IF;

  -- Add mic_enabled
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'mic_enabled'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN mic_enabled BOOLEAN NOT NULL DEFAULT false;
    RAISE NOTICE 'Added mic_enabled column';
  END IF;

  -- Add camera_enabled
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'camera_enabled'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN camera_enabled BOOLEAN NOT NULL DEFAULT false;
    RAISE NOTICE 'Added camera_enabled column';
  END IF;

  -- Add updated_at if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN updated_at TIMESTAMPTZ DEFAULT now();
    RAISE NOTICE 'Added updated_at column';
  END IF;
END $$;

-- Step 4: Create indexes for call_room_id
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_active ON public.call_participants(call_room_id, left_at) WHERE left_at IS NULL;

-- Step 5: Ensure RLS is enabled
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

-- Step 6: Update RLS policies to work with call_room_id
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;

-- Policy: View participants (works with both call_id and call_room_id)
CREATE POLICY "Users can view call participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (
    -- For event calls (using call_room_id)
    (
      call_room_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.call_rooms
        WHERE call_rooms.id = call_participants.call_room_id
        AND call_rooms.status = 'active'
      )
    )
    OR
    -- For community calls (using call_id) - keep existing logic
    (
      call_id IS NOT NULL AND
      EXISTS (
        SELECT 1 FROM public.community_calls
        WHERE community_calls.id = call_participants.call_id
        AND community_calls.status = 'active'
      )
    )
  );

-- Policy: Join calls
CREATE POLICY "Users can join calls"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    (
      -- For event calls
      (
        call_room_id IS NOT NULL AND
        EXISTS (
          SELECT 1 FROM public.call_rooms
          WHERE call_rooms.id = call_participants.call_room_id
          AND call_rooms.status = 'active'
        )
      )
      OR
      -- For community calls
      (
        call_id IS NOT NULL AND
        EXISTS (
          SELECT 1 FROM public.community_calls
          WHERE community_calls.id = call_participants.call_id
          AND community_calls.status = 'active'
        )
      )
    )
  );

-- Policy: Update own state
CREATE POLICY "Users can update their own state"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Policy: Leave calls
CREATE POLICY "Users can leave calls"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Step 7: Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

-- Step 8: Verify structure
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
ORDER BY ordinal_position;

