-- Complete RLS fix for appointments table
-- This ensures anon users can insert AND read their inserts

-- First, make sure patient_id and call_id are nullable
DO $$ 
BEGIN
    -- Check if columns exist and make them nullable
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'appointments' AND column_name = 'patient_id'
    ) THEN
        ALTER TABLE appointments ALTER COLUMN patient_id DROP NOT NULL;
    END IF;
    
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'appointments' AND column_name = 'call_id'
    ) THEN
        ALTER TABLE appointments ALTER COLUMN call_id DROP NOT NULL;
    END IF;
END $$;

-- Drop all existing anon policies
DROP POLICY IF EXISTS "Allow anon users to insert appointments" ON appointments;
DROP POLICY IF EXISTS "Allow anon users to select appointments" ON appointments;

-- Create INSERT policy for anon
CREATE POLICY "Allow anon users to insert appointments"
ON appointments FOR INSERT
TO anon
WITH CHECK (true);

-- Create SELECT policy for anon (needed for .select() after insert)
CREATE POLICY "Allow anon users to select appointments"
ON appointments FOR SELECT
TO anon
USING (true);

-- Verify the changes
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns 
WHERE table_name = 'appointments' 
    AND column_name IN ('patient_id', 'call_id', 'full_name', 'email')
ORDER BY column_name;

-- Verify policies
SELECT policyname, roles, cmd
FROM pg_policies 
WHERE tablename = 'appointments'
ORDER BY policyname;
