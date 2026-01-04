-- QUICK FIX: Add call_room_id to existing call_participants table
-- Copy and paste this into Supabase SQL Editor

-- Step 1: Add call_room_id column (if it doesn't exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_room_id'
  ) THEN
    -- Verify call_rooms exists first
    IF EXISTS (
      SELECT 1 FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'call_rooms'
    ) THEN
      ALTER TABLE public.call_participants 
      ADD COLUMN call_room_id UUID REFERENCES public.call_rooms(id) ON DELETE CASCADE;
      
      RAISE NOTICE 'Successfully added call_room_id column';
    ELSE
      RAISE EXCEPTION 'call_rooms table does not exist. Run the call_rooms migration first.';
    END IF;
  ELSE
    RAISE NOTICE 'call_room_id column already exists';
  END IF;
END $$;

-- Step 2: Create index
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);

-- Step 3: Verify it worked
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
  AND column_name = 'call_room_id';

