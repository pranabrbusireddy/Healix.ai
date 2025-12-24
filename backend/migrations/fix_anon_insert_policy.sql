-- Fix Row Level Security to allow anonymous inserts for voice agent

-- Drop existing anon policy if it exists
DROP POLICY IF EXISTS "Allow anon users to insert appointments" ON appointments;

-- Create policy to allow anonymous users to insert appointments
-- This is CRITICAL for the voice agent to work
CREATE POLICY "Allow anon users to insert appointments"
ON appointments FOR INSERT
TO anon
WITH CHECK (true);

-- Verify policies
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies 
WHERE tablename = 'appointments'
ORDER BY policyname;
