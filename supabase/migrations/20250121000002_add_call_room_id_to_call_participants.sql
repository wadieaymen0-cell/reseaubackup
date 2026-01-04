-- Add call_room_id column to existing call_participants table
-- This migration handles the case where call_participants exists but doesn't have call_room_id

DO $$
BEGIN
  -- Check if call_participants table exists
  IF EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants'
  ) THEN
    -- Table exists, check if call_room_id column exists
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'call_participants' 
      AND column_name = 'call_room_id'
    ) THEN
      -- Verify call_rooms table exists before adding foreign key
      IF EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'call_rooms'
      ) THEN
        -- Add call_room_id column with foreign key
        ALTER TABLE public.call_participants 
        ADD COLUMN call_room_id UUID REFERENCES public.call_rooms(id) ON DELETE CASCADE;
        
        RAISE NOTICE 'Added call_room_id column to existing call_participants table';
      ELSE
        RAISE EXCEPTION 'call_rooms table does not exist. Please run the call_rooms migration first.';
      END IF;
    ELSE
      RAISE NOTICE 'call_room_id column already exists in call_participants table';
    END IF;
  ELSE
    -- Table doesn't exist, create it with all columns
    CREATE TABLE public.call_participants (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      call_room_id UUID NOT NULL REFERENCES public.call_rooms(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      hand_raised BOOLEAN NOT NULL DEFAULT false,
      mic_enabled BOOLEAN NOT NULL DEFAULT false,
      camera_enabled BOOLEAN NOT NULL DEFAULT false,
      joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      left_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(call_room_id, user_id)
    );
    
    RAISE NOTICE 'Created call_participants table with call_room_id column';
  END IF;
END $$;

-- Create index on call_room_id if it doesn't exist
CREATE INDEX IF NOT EXISTS idx_call_participants_call_room_id ON public.call_participants(call_room_id);

-- Create index for active participants if it doesn't exist
CREATE INDEX IF NOT EXISTS idx_call_participants_active ON public.call_participants(call_room_id, left_at) WHERE left_at IS NULL;

-- Ensure RLS is enabled
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;

-- Drop and recreate RLS policies to ensure they're correct
DROP POLICY IF EXISTS "Users can view call participants" ON public.call_participants;
DROP POLICY IF EXISTS "Users can join calls" ON public.call_participants;
DROP POLICY IF EXISTS "Users can update their own state" ON public.call_participants;
DROP POLICY IF EXISTS "Users can leave calls" ON public.call_participants;

-- RLS Policies for call_participants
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

-- Grant permissions
GRANT ALL ON public.call_participants TO authenticated;

