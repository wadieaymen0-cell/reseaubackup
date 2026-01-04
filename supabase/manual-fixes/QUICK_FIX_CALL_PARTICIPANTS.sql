-- QUICK FIX: Make call_id nullable or drop it
-- Copy and paste this into Supabase SQL Editor

-- Step 1: Check current structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
ORDER BY ordinal_position;

-- Step 2: Make call_id nullable (if it exists and is NOT NULL)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_id'
    AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.call_participants 
    ALTER COLUMN call_id DROP NOT NULL;
    RAISE NOTICE 'Made call_id nullable';
  END IF;
END $$;

-- Step 3: Ensure call_room_id exists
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
      RAISE EXCEPTION 'call_rooms table does not exist';
    END IF;
  END IF;
END $$;

-- Step 4: Add other missing columns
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
  END IF;

  -- Add joined_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'joined_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN joined_at TIMESTAMPTZ DEFAULT now();
  END IF;

  -- Add left_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'left_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN left_at TIMESTAMPTZ;
  END IF;

  -- Add updated_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE public.call_participants 
    ADD COLUMN updated_at TIMESTAMPTZ DEFAULT now();
  END IF;

  RAISE NOTICE 'All columns added successfully';
END $$;

-- Step 5: Create indexes
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);
CREATE INDEX IF NOT EXISTS idx_call_participants_user_id ON public.call_participants(user_id);

-- Step 6: Verify final structure
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
ORDER BY ordinal_position;

