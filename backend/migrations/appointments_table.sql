-- Create appointments table for voice agent
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    insurance_provider TEXT,
    reason TEXT NOT NULL,
    preferred_date TEXT,
    preferred_time TEXT,
    transcript TEXT,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create index for status
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);

-- Create index for created_at
CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON appointments(created_at DESC);

-- Enable Row Level Security
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- Create policy to allow authenticated users to insert
CREATE POLICY "Allow authenticated users to insert appointments"
ON appointments FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create policy to allow authenticated users to read appointments
CREATE POLICY "Allow authenticated users to view appointments"
ON appointments FOR SELECT
TO authenticated
USING (true);

-- Create policy to allow authenticated users to update appointments
CREATE POLICY "Allow authenticated users to update appointments"
ON appointments FOR UPDATE
TO authenticated
USING (true);
