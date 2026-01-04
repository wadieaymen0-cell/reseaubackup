-- Fix community_calls table schema to ensure creator_id column exists
-- This migration handles the case where started_by might exist instead of creator_id

DO $$
BEGIN
  -- Check if started_by exists and creator_id doesn't
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'started_by'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'creator_id'
  ) THEN
    -- Rename started_by to creator_id
    ALTER TABLE community_calls RENAME COLUMN started_by TO creator_id;
  END IF;

  -- If neither exists, add creator_id
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'creator_id'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN creator_id uuid REFERENCES profiles(id) ON DELETE CASCADE;
    
    -- If started_by exists, copy data and drop it
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'community_calls' AND column_name = 'started_by'
    ) THEN
      UPDATE community_calls SET creator_id = started_by WHERE creator_id IS NULL;
      ALTER TABLE community_calls DROP COLUMN started_by;
    END IF;
    
    -- Make creator_id NOT NULL after data migration
    ALTER TABLE community_calls ALTER COLUMN creator_id SET NOT NULL;
  END IF;
END $$;

-- Ensure all required columns exist for the full schema
DO $$
BEGIN
  -- Add title if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'title'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN title text;
    UPDATE community_calls SET title = 'Community Call' WHERE title IS NULL;
    ALTER TABLE community_calls ALTER COLUMN title SET NOT NULL;
  END IF;

  -- Add type if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'type'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN type text DEFAULT 'video_call';
    -- If call_type exists, migrate data
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_name = 'community_calls' AND column_name = 'call_type'
    ) THEN
      UPDATE community_calls SET type = CASE 
        WHEN call_type = 'video' THEN 'video_call'
        WHEN call_type = 'audio' THEN 'video_call'
        ELSE 'video_call'
      END;
    END IF;
    ALTER TABLE community_calls ALTER COLUMN type SET NOT NULL;
  END IF;

  -- Add room_id if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'room_id'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN room_id text;
    -- Generate unique room_id for existing rows
    UPDATE community_calls SET room_id = 'room-' || id::text WHERE room_id IS NULL;
    ALTER TABLE community_calls ALTER COLUMN room_id SET NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_calls_room_id ON community_calls(room_id);
  END IF;

  -- Add status if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'status'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN status text DEFAULT 'active';
    ALTER TABLE community_calls ALTER COLUMN status SET NOT NULL;
  END IF;

  -- Add started_at if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'started_at'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN started_at timestamptz;
    -- Use created_at as fallback
    UPDATE community_calls SET started_at = created_at WHERE started_at IS NULL;
  END IF;

  -- Add ended_at if missing (already exists in some migrations, but ensure it's there)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'ended_at'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN ended_at timestamptz;
  END IF;

  -- Add description if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'description'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN description text;
  END IF;

  -- Add save_recording if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'save_recording'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN save_recording boolean DEFAULT false;
  END IF;

  -- Add save_as if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'save_as'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN save_as text;
  END IF;
END $$;

-- Add constraints if they don't exist
DO $$
BEGIN
  -- Type constraint
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'community_calls_type_check'
  ) THEN
    ALTER TABLE community_calls ADD CONSTRAINT community_calls_type_check 
      CHECK (type IN ('video_call', 'live_stream'));
  END IF;

  -- Status constraint
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'community_calls_status_check'
  ) THEN
    ALTER TABLE community_calls ADD CONSTRAINT community_calls_status_check 
      CHECK (status IN ('scheduled', 'active', 'ended'));
  END IF;
END $$;

-- Ensure realtime is enabled
ALTER PUBLICATION supabase_realtime ADD TABLE community_calls;

