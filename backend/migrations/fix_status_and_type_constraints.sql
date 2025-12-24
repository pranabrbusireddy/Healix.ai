-- Fix constraints for voice agent appointments

-- 1. Drop and recreate status constraint to add 'pending'
ALTER TABLE appointments 
  DROP CONSTRAINT IF EXISTS appointments_status_check;

ALTER TABLE appointments 
  ADD CONSTRAINT appointments_status_check 
  CHECK (status = ANY (ARRAY[
    'pending'::text,
    'scheduled'::text, 
    'confirmed'::text, 
    'completed'::text, 
    'cancelled'::text, 
    'no_show'::text, 
    'rescheduled'::text
  ]));

-- 2. Make appointment_type nullable (voice agent will set it based on reason)
ALTER TABLE appointments 
  ALTER COLUMN appointment_type DROP NOT NULL;

-- Verify the changes
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'appointments'::regclass
  AND conname IN ('appointments_status_check', 'appointments_appointment_type_check')
ORDER BY conname;
