/*
  # Fix Event Creation Policies
  
  Problem: Multiple conflicting INSERT policies on events table
  - "Room owners and admins can create events"
  - "Authenticated users can create events"  
  - "Only admins can create events"
  
  In PostgreSQL RLS, with multiple restrictive policies, ALL must pass.
  This causes event creation to fail.
  
  Solution: Drop all INSERT policies and create a single clear one
  that allows event_admins to create events.
*/

-- Drop all existing INSERT policies on events
DROP POLICY IF EXISTS "Room owners and admins can create events" ON events;
DROP POLICY IF EXISTS "Authenticated users can create events" ON events;
DROP POLICY IF EXISTS "Only admins can create events" ON events;
DROP POLICY IF EXISTS "Admins can create events" ON events;

-- Create a single clear INSERT policy for admins
CREATE POLICY "Event admins can create events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM event_admins
      WHERE event_admins.user_id = auth.uid()
    )
  );

-- Ensure UPDATE policy exists for admins
DROP POLICY IF EXISTS "Only admins can update events" ON events;
DROP POLICY IF EXISTS "Room owners and admins can update events" ON events;

CREATE POLICY "Event admins can update events"
  ON events FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM event_admins
      WHERE event_admins.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM event_admins
      WHERE event_admins.user_id = auth.uid()
    )
  );

-- Ensure DELETE policy exists for admins  
DROP POLICY IF EXISTS "Only admins can delete events" ON events;

CREATE POLICY "Event admins can delete events"
  ON events FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM event_admins
      WHERE event_admins.user_id = auth.uid()
    )
  );

-- Ensure SELECT policy allows everyone to view events
DROP POLICY IF EXISTS "Anyone can view events" ON events;

CREATE POLICY "Anyone can view events"
  ON events FOR SELECT
  TO authenticated
  USING (true);

-- Also ensure user_rooms INSERT policy works for authenticated users
DROP POLICY IF EXISTS "Users can create own room" ON user_rooms;

CREATE POLICY "Users can create own room"
  ON user_rooms FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

