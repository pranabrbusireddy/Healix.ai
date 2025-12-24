-- Add missing columns to existing appointments table for voice agent
-- This preserves the existing Calendly integration structure

ALTER TABLE appointments 
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS insurance_provider TEXT,
  ADD COLUMN IF NOT EXISTS reason TEXT;

-- Make patient_id and call_id nullable since voice agent won't have these initially
ALTER TABLE appointments 
  ALTER COLUMN patient_id DROP NOT NULL,
  ALTER COLUMN call_id DROP NOT NULL;

-- Verify the updated schema
SELECT column_name, data_type, is_nullable
FROM information_schema.columns 
WHERE table_name = 'appointments'
ORDER BY ordinal_position;

-- Test query to ensure it works
SELECT COUNT(*) as total_appointments FROM appointments;
