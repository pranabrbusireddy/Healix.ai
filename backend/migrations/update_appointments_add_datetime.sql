-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow authenticated users to insert appointments" ON appointments;
DROP POLICY IF EXISTS "Allow authenticated users to view appointments" ON appointments;
DROP POLICY IF EXISTS "Allow authenticated users to update appointments" ON appointments;

-- Add new columns if they don't exist
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS preferred_date TEXT;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS preferred_time TEXT;

-- Recreate policies
CREATE POLICY "Allow authenticated users to insert appointments"
ON appointments FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Allow authenticated users to view appointments"
ON appointments FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow authenticated users to update appointments"
ON appointments FOR UPDATE
TO authenticated
USING (true);

-- Also allow anon users to insert (for the voice agent)
CREATE POLICY "Allow anon users to insert appointments"
ON appointments FOR INSERT
TO anon
WITH CHECK (true);
