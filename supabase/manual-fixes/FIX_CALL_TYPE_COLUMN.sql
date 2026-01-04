-- FIX: Make call_type nullable or add default value
-- This fixes the "null value in column call_type violates not-null constraint" error

DO $$
BEGIN
  -- Check if call_type column exists
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'call_participants' 
    AND column_name = 'call_type'
  ) THEN
    -- Check if it's NOT NULL
    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'call_participants' 
      AND column_name = 'call_type'
      AND is_nullable = 'NO'
    ) THEN
      -- Make it nullable OR add a default value
      -- Option 1: Make it nullable
      ALTER TABLE public.call_participants 
      ALTER COLUMN call_type DROP NOT NULL;
      
      -- Option 2: Add default value (uncomment if you prefer this)
      -- ALTER TABLE public.call_participants 
      -- ALTER COLUMN call_type SET DEFAULT 'event_call';
      
      RAISE NOTICE 'Made call_type column nullable';
    ELSE
      RAISE NOTICE 'call_type column is already nullable';
    END IF;
  ELSE
    RAISE NOTICE 'call_type column does not exist - this is fine for event calls';
  END IF;
END $$;

-- Verify the change
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'call_participants'
  AND column_name = 'call_type';

