-- Make scheduled_at nullable for voice agent appointments
-- Voice agent collects preferred_date/preferred_time as text, 
-- actual scheduled_at timestamp will be set later by staff

ALTER TABLE appointments 
  ALTER COLUMN scheduled_at DROP NOT NULL;

-- Verify the change
SELECT column_name, is_nullable, data_type
FROM information_schema.columns 
WHERE table_name = 'appointments' 
  AND column_name = 'scheduled_at';
