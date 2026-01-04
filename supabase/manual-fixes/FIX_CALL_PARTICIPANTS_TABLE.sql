-- COMPLETE FIX: Add all missing columns to existing call_participants table
-- This handles the case where call_participants exists but is missing required columns

DO $$
BEGIN
  -- Verify call_rooms table exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'call_rooms'
  ) THEN
    RAISE EXCEPTION 'call_rooms table does not exist. Please run the call_rooms migration first.';
  END IF;

  -- Add call_room_id column (if missing)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_room_id'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN call_room_id UUID REFERENCES public.call_rooms(id) ON DELETE CASCADE;
    RAISE NOTICE 'Added call_room_id column';
  END IF;

  -- Add hand_raised column (if missing)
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

  -- Add mic_enabled column (if missing)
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

  -- Add camera_enabled column (if missing)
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

  -- Add joined_at column (if missing)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'joined_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN joined_at TIMESTAMPTZ DEFAULT now();
    RAISE NOTICE 'Added joined_at column';
  END IF;

  -- Add left_at column (if missing)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'left_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN left_at TIMESTAMPTZ;
    RAISE NOTICE 'Added left_at column';
  END IF;

  -- Add updated_at column (if missing)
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

  RAISE NOTICE 'All required columns have been added to call_participants table';
END $$;

-- Create unique constraint if it doesn't exist (for call_room_id + user_id)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND constraint_type = 'UNIQUE'
    AND constraint_name LIKE '%call_room_id%user_id%'
  ) THEN
    -- Try to create unique constraint
    BEGIN
      ALTER TABLE public.call_participants 
      ADD CONSTRAINT call_participants_call_room_user_unique UNIQUE(call_room_id, user_id);
      RAISE NOTICE 'Added unique constraint on (call_room_id, user_id)';
    EXCEPTION
      WHEN duplicate_table THEN
        RAISE NOTICE 'Unique constraint already exists';
      WHEN OTHERS THEN
        RAISE WARNING 'Could not add unique constraint: %', SQLERRM;
    END;
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_user_id ON public.call_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_active ON public.call_participants(call_room_id, left_at) WHERE left_at IS NULL;

-- Enable RLS
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;

-- Create RLS policies
CREATE POLICY "Users can view call participants"
  ON public.call_participants
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.call_rooms
      WHERE call_rooms.id = call_participants.call_room_id
      AND call_rooms.status = 'active'
    )
  );

CREATE POLICY "Users can join calls"
  ON public.call_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.call_rooms
      WHERE call_rooms.id = call_participants.call_room_id
      AND call_rooms.status = 'active'
    )
  );

CREATE POLICY "Users can update their own state"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can leave calls"
  ON public.call_participants
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Create trigger for updated_at if function exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.routines 
    WHERE routine_schema = 'public' 
    AND routine_name = 'update_updated_at_column'
  ) THEN
    DROP TRIGGER IF EXISTS update_call_participants_updated_at ON public.call_participants;
    CREATE TRIGGER update_call_participants_updated_at
      BEFORE UPDATE ON public.call_participants
      FOR EACH ROW
      EXECUTE FUNCTION public.update_updated_at_column();
    RAISE NOTICE 'Created trigger for updated_at';
  END IF;
END $$;

-- Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

-- Verify all columns exist
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
ORDER BY ordinal_position;

