/*
  # Add Storage Delete Policies for Message Media Files

  This migration adds RLS policies to allow users to delete their own files from storage buckets
  when deleting messages. This ensures proper cleanup of media files (audio, images, videos)
  when messages are deleted.

  1. Storage Bucket Policies
    - Allow users to delete files from user-media bucket where path starts with their user ID
    - This ensures users can only delete their own files

  2. Security
    - Users can only delete files in folders matching their user ID
    - Prevents unauthorized deletion of other users' files
*/

-- Enable RLS on storage.objects (if not already enabled)
-- Note: Supabase storage RLS is managed through storage policies, not SQL policies

-- Create policy to allow users to delete their own files from user-media bucket
-- This policy allows deletion of files where the folder path matches the user's ID
CREATE POLICY IF NOT EXISTS "Users can delete own files from user-media"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-media' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Alternative policy using path matching (more flexible)
-- This allows deletion if the path starts with the user's ID
CREATE POLICY IF NOT EXISTS "Users can delete own files by path"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-media'
  AND (name LIKE auth.uid()::text || '/%')
);

