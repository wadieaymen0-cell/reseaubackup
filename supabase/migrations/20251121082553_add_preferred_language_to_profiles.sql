/*
  # Add Preferred Language to Profiles
  
  1. Summary
    - Add preferred_language column to profiles table for i18n support
    - Default to 'en' (English)
    - Support 'en' and 'fr' languages
  
  2. Changes
    - Add preferred_language column with CHECK constraint
    - Create index for efficient querying
    - Update existing profiles to have default language
  
  3. Security
    - Column accessible through existing RLS policies
*/

-- Add preferred_language column to profiles table
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS preferred_language TEXT DEFAULT 'en' CHECK (preferred_language IN ('en', 'fr'));

-- Create index for efficient querying
CREATE INDEX IF NOT EXISTS idx_profiles_preferred_language ON profiles(preferred_language);

-- Update existing profiles to have default language
UPDATE profiles SET preferred_language = 'en' WHERE preferred_language IS NULL;
