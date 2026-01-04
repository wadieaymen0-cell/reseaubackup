-- FINAL FIX: Fix call_participants table for event calls
-- This handles the call_type NOT NULL constraint error

-- Step 1: Make call_type nullable OR add default (if it exists and is NOT NULL)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_type'
    AND is_nullable = 'NO'
  ) THEN
    -- Option A: Make it nullable (safer)
    ALTER TABLE public.call_participants 
    ALTER COLUMN call_type DROP NOT NULL;
    
    -- Option B: Add default value (uncomment if you prefer)
    -- ALTER TABLE public.call_participants 
    -- ALTER COLUMN call_type SET DEFAULT 'event';
    
    RAISE NOTICE 'Made call_type column nullable';
  ELSIF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_type'
  ) THEN
    -- Column doesn't exist - this is fine, our code will work without it
    RAISE NOTICE 'call_type column does not exist - this is fine for event calls';
  ELSE
    RAISE NOTICE 'call_type column is already nullable';
  END IF;
END $$;

-- Step 2: Ensure all required columns exist
DO $$
BEGIN
  -- Add call_room_id if missing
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
    END IF;
  END IF;

  -- Add hand_raised if missing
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

  -- Add mic_enabled if missing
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

  -- Add camera_enabled if missing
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

  -- Add joined_at if missing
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

  -- Add left_at if missing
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
END $$;

-- Step 3: Create indexes
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_user_id ON public.call_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_active ON public.call_participants(call_room_id, left_at) WHERE left_at IS NULL;

-- Step 4: Verify all columns
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
ORDER BY ordinal_position;

