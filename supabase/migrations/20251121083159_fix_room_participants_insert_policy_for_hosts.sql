/*
  # Fix Room Participants Insert Policy for Hosts
  
  1. Summary
    - Allow hosts to join their own rooms regardless of lock status
    - Participants can only join unlocked rooms
    - Fixes issue where hosts couldn't join their own rooms
  
  2. Changes
    - Drop existing "Users can join as participants" policy
    - Create new policy that allows hosts to always join their own rooms
    - Create new policy that allows other users to join only unlocked rooms
  
  3. Security
    - Hosts can always join rooms they created
    - Regular participants can only join unlocked, active rooms
    - All users must be authenticated
*/

-- Drop the existing restrictive policy
DROP POLICY IF EXISTS "Users can join as participants" ON room_participants;

-- Create separate policies for hosts and participants
CREATE POLICY "Hosts can join their own rooms"
  ON room_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() 
    AND EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_participants.room_id
      AND vr.host_id = auth.uid()
      AND vr.is_active = true
    )
  );

CREATE POLICY "Users can join unlocked rooms"
  ON room_participants
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid() 
    AND EXISTS (
      SELECT 1 FROM video_rooms vr
      WHERE vr.id = room_participants.room_id
      AND vr.is_active = true
      AND (vr.is_locked = false OR vr.is_locked IS NULL)
    )
  );
