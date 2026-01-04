/*
  # Create Live Video Rooms System
  
  1. Summary
    - Complete video conference system with WebRTC support
    - Real-time participant tracking and state management
    - Chat messages and room controls for admins
  
  2. New Tables
    - `video_rooms`
      - `id` (uuid, primary key) - Matches event.id
      - `event_id` (uuid, references events)
      - `host_id` (uuid, references profiles)
      - `is_active` (boolean)
      - `started_at` (timestamptz)
      - `ended_at` (timestamptz)
      - `participant_count` (integer)
      - `is_locked` (boolean) - Prevents new joins
      
    - `room_participants`
      - `id` (uuid, primary key)
      - `room_id` (uuid, references video_rooms)
      - `user_id` (uuid, references profiles)
      - `peer_id` (text) - WebRTC peer identifier
      - `is_host` (boolean)
      - `is_muted` (boolean)
      - `is_camera_off` (boolean)
      - `is_screen_sharing` (boolean)
      - `hand_raised` (boolean)
      - `network_quality` (text) - 'good', 'medium', 'poor'
      - `joined_at` (timestamptz)
      - `left_at` (timestamptz)
      
    - `room_chat_messages`
      - `id` (uuid, primary key)
      - `room_id` (uuid, references video_rooms)
      - `sender_id` (uuid, references profiles)
      - `message` (text)
      - `created_at` (timestamptz)
  
  3. Security
    - Enable RLS on all tables
    - Participants can view their room data
    - Admins have full control
    - Anyone can read chat messages in their room
  
  4. Realtime
    - Enable realtime on all tables for live updates
*/

-- Create video_rooms table
CREATE TABLE IF NOT EXISTS video_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  host_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  is_active boolean DEFAULT true,
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  participant_count integer DEFAULT 0,
  is_locked boolean DEFAULT false,
  UNIQUE(event_id)
);

-- Create room_participants table
CREATE TABLE IF NOT EXISTS room_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES video_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  peer_id text,
  is_host boolean DEFAULT false,
  is_muted boolean DEFAULT false,
  is_camera_off boolean DEFAULT false,
  is_screen_sharing boolean DEFAULT false,
  hand_raised boolean DEFAULT false,
  hand_raised_at timestamptz,
  network_quality text DEFAULT 'good',
  joined_at timestamptz DEFAULT now(),
  left_at timestamptz,
  UNIQUE(room_id, user_id)
);

-- Create room_chat_messages table
CREATE TABLE IF NOT EXISTS room_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES video_rooms(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (length(message) <= 500),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE video_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_chat_messages ENABLE ROW LEVEL SECURITY;

-- Policies for video_rooms
CREATE POLICY "Anyone can view active rooms"
  ON video_rooms FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admins can create rooms"
  ON video_rooms FOR INSERT
  TO authenticated
  WITH CHECK (
    host_id = auth.uid()
    AND is_current_user_admin()
  );

CREATE POLICY "Hosts can update their rooms"
  ON video_rooms FOR UPDATE
  TO authenticated
  USING (host_id = auth.uid());

-- Policies for room_participants
CREATE POLICY "Participants can view room members"
  ON room_participants FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_id
      AND vr.is_active = true
    )
  );

CREATE POLICY "Users can join as participants"
  ON room_participants FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_id
      AND vr.is_active = true
      AND vr.is_locked = false
    )
  );

CREATE POLICY "Participants can update their own state"
  ON room_participants FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Hosts can update any participant"
  ON room_participants FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_id
      AND vr.host_id = auth.uid()
    )
  );

CREATE POLICY "Participants can leave"
  ON room_participants FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Hosts can remove participants"
  ON room_participants FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_id
      AND vr.host_id = auth.uid()
    )
  );

-- Policies for room_chat_messages
CREATE POLICY "Participants can view room chat"
  ON room_chat_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM room_participants rp
      WHERE rp.room_id = room_chat_messages.room_id
      AND rp.user_id = auth.uid()
      AND rp.left_at IS NULL
    )
  );

CREATE POLICY "Participants can send messages"
  ON room_chat_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM room_participants rp
      WHERE rp.room_id = room_chat_messages.room_id
      AND rp.user_id = auth.uid()
      AND rp.left_at IS NULL
    )
  );

-- Create function to update participant count
CREATE OR REPLACE FUNCTION update_room_participant_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.left_at IS NULL THEN
    UPDATE video_rooms
    SET participant_count = participant_count + 1
    WHERE id = NEW.room_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.left_at IS NOT NULL AND OLD.left_at IS NULL THEN
    UPDATE video_rooms
    SET participant_count = GREATEST(participant_count - 1, 0)
    WHERE id = NEW.room_id;
  ELSIF TG_OP = 'DELETE' AND OLD.left_at IS NULL THEN
    UPDATE video_rooms
    SET participant_count = GREATEST(participant_count - 1, 0)
    WHERE id = OLD.room_id;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger for participant count
DROP TRIGGER IF EXISTS update_participant_count_trigger ON room_participants;
CREATE TRIGGER update_participant_count_trigger
AFTER INSERT OR UPDATE OR DELETE ON room_participants
FOR EACH ROW
EXECUTE FUNCTION update_room_participant_count();

-- Create function to auto-lower hand after 30 seconds
CREATE OR REPLACE FUNCTION auto_lower_hand()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE room_participants
  SET hand_raised = false, hand_raised_at = NULL
  WHERE hand_raised = true
  AND hand_raised_at < now() - interval '30 seconds';
END;
$$;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_video_rooms_event_id ON video_rooms(event_id);
CREATE INDEX IF NOT EXISTS idx_video_rooms_is_active ON video_rooms(is_active);
CREATE INDEX IF NOT EXISTS idx_room_participants_room_id ON room_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_room_participants_user_id ON room_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_room_participants_left_at ON room_participants(left_at) WHERE left_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_room_chat_messages_room_id ON room_chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_room_chat_messages_created_at ON room_chat_messages(created_at DESC);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE video_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE room_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE room_chat_messages;
