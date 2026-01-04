-- FIX: Handle call_id vs call_room_id mismatch in call_participants table
-- This migration fixes the NOT NULL constraint error

DO $$
BEGIN
  -- Check if call_id column exists and has NOT NULL constraint
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_id'
    AND is_nullable = 'NO'
  ) THEN
    -- Option 1: If call_room_id exists, we can drop call_id or make it nullable
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'call_participants' 
      AND column_name = 'call_room_id'
    ) THEN
      -- call_room_id exists, so we can make call_id nullable or drop it
      -- First, check if call_id is being used
      IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE table_schema = 'public' 
        AND table_name = 'call_participants' 
        AND constraint_name LIKE '%call_id%'
        AND constraint_type = 'FOREIGN KEY'
      ) THEN
        -- call_id has a foreign key, make it nullable instead of dropping
        ALTER TABLE public.call_participants 
        ALTER COLUMN call_id DROP NOT NULL;
        RAISE NOTICE 'Made call_id column nullable (call_room_id is the primary column)';
      ELSE
        -- No foreign key, we can drop it
        ALTER TABLE public.call_participants 
        DROP COLUMN IF EXISTS call_id;
        RAISE NOTICE 'Dropped call_id column (using call_room_id instead)';
      END IF;
    ELSE
      -- call_room_id doesn't exist, but call_id does
      -- Make call_id nullable temporarily, then we'll add call_room_id
      ALTER TABLE public.call_participants 
      ALTER COLUMN call_id DROP NOT NULL;
      RAISE NOTICE 'Made call_id nullable to allow migration';
      
      -- Now add call_room_id
      IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'call_rooms'
      ) THEN
        ALTER TABLE public.call_participants 
        ADD COLUMN IF NOT EXISTS call_room_id UUID REFERENCES public.call_rooms(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added call_room_id column';
      END IF;
    END IF;
  END IF;

  -- Ensure call_room_id exists and is NOT NULL
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_room_id'
  ) THEN
    -- Make sure call_room_id is NOT NULL (if there's no data yet)
    BEGIN
      ALTER TABLE public.call_participants 
      ALTER COLUMN call_room_id SET NOT NULL;
      RAISE NOTICE 'Set call_room_id as NOT NULL';
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Could not set call_room_id as NOT NULL (may have existing NULL values): %', SQLERRM;
    END;
  END IF;

  RAISE NOTICE 'Fixed call_id/call_room_id mismatch';
END $$;

-- Verify the fix
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
  AND column_name IN ('call_id', 'call_room_id')
ORDER BY column_name;

