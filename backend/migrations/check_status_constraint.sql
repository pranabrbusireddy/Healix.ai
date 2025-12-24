-- Check what the status constraint is and list valid values
SELECT 
    conname AS constraint_name,
    pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'appointments'::regclass
  AND conname LIKE '%status%';

-- Drop the constraint if needed (uncomment to run)
-- ALTER TABLE appointments DROP CONSTRAINT appointments_status_check;

-- Or view all constraints
SELECT 
    conname,
    pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = 'appointments'::regclass
ORDER BY conname;
