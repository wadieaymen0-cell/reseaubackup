-- Ensure community_calls table has all required columns
-- This migration fixes schema cache issues by ensuring the table structure is correct

DO $$
BEGIN
  -- Ensure creator_id exists (handle both started_by and creator_id)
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

  -- If creator_id doesn't exist, add it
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

  -- Ensure all required columns exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'title'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN title text;
    UPDATE community_calls SET title = 'Community Call' WHERE title IS NULL;
    ALTER TABLE community_calls ALTER COLUMN title SET NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'type'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN type text DEFAULT 'video_call';
    ALTER TABLE community_calls ALTER COLUMN type SET NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'room_id'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN room_id text;
    UPDATE community_calls SET room_id = 'room-' || id::text WHERE room_id IS NULL;
    ALTER TABLE community_calls ALTER COLUMN room_id SET NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_calls_room_id ON community_calls(room_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'status'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN status text DEFAULT 'active';
    ALTER TABLE community_calls ALTER COLUMN status SET NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'started_at'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN started_at timestamptz;
    UPDATE community_calls SET started_at = created_at WHERE started_at IS NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'ended_at'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN ended_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'description'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN description text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'save_recording'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN save_recording boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'community_calls' AND column_name = 'save_as'
  ) THEN
    ALTER TABLE community_calls ADD COLUMN save_as text;
  END IF;
END $$;

-- Ensure constraints exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'community_calls_type_check'
  ) THEN
    ALTER TABLE community_calls ADD CONSTRAINT community_calls_type_check 
      CHECK (type IN ('video_call', 'live_stream'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'community_calls_status_check'
  ) THEN
    ALTER TABLE community_calls ADD CONSTRAINT community_calls_status_check 
      CHECK (status IN ('scheduled', 'active', 'ended'));
  END IF;
END $$;

-- Ensure realtime is enabled on community_calls
DO $$
BEGIN
  -- Add table to realtime publication if not already there
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
    AND tablename = 'community_calls'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE community_calls;
  END IF;
END $$;

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_community_calls_community_id ON community_calls(community_id);
CREATE INDEX IF NOT EXISTS idx_community_calls_status ON community_calls(status);
CREATE INDEX IF NOT EXISTS idx_community_calls_creator_id ON community_calls(creator_id);

