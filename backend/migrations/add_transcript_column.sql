-- Add transcript column to existing appointments table
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS transcript TEXT;
