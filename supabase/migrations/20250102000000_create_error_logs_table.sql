-- Create error_logs table for centralized error tracking
CREATE TABLE IF NOT EXISTS error_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  datetime TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  userid UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  file TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  error_message TEXT NOT NULL,
  stack TEXT,
  url TEXT,
  user_agent TEXT,
  additional_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for efficient querying
CREATE INDEX IF NOT EXISTS idx_error_logs_datetime ON error_logs(datetime DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_userid ON error_logs(userid) WHERE userid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_error_logs_severity ON error_logs(severity);
CREATE INDEX IF NOT EXISTS idx_error_logs_file ON error_logs(file);

-- RLS Policy: Only service role can insert (no public access)
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

-- Policy: Only service role can read/write
CREATE POLICY "Service role only" ON error_logs
  FOR ALL
  USING (false)
  WITH CHECK (false);

-- Note: This table should only be accessed via the API route with service role key
-- Regular users cannot access this table directly

