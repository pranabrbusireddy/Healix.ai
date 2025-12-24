-- Seed mock appointment data for testing
-- Run this in Supabase SQL Editor after running the migrations

-- Insert sample appointments
INSERT INTO appointments (full_name, email, phone, insurance_provider, reason, preferred_date, preferred_time, transcript, status, created_at) VALUES
('John Smith', 'john.smith@example.com', '555-123-4567', 'Blue Cross', 'Toothache', 'December 25, 2024', '2:30 PM', 'Patient: I have a toothache
Maya: I can help with that. May I have your full name?
Patient: John Smith
Maya: And your email?
Patient: john.smith@example.com', 'pending', NOW()),

('Sarah Johnson', 'sarah.j@test.com', '555-987-6543', 'Aetna', 'Cleaning', 'December 26, 2024', '10:00 AM', 'Patient: I need a cleaning
Maya: Certainly. May I have your full name?
Patient: Sarah Johnson
Maya: And your email?
Patient: sarah.j@test.com', 'confirmed', NOW() - INTERVAL '1 day'),

('Mike Davis', 'mike.davis@email.com', '555-456-7890', NULL, 'Consultation for braces', 'December 27, 2024', '3:00 PM', 'Patient: I want to get braces
Maya: I can help schedule that. May I have your full name?
Patient: Mike Davis
Maya: And your email?
Patient: mike.davis@email.com', 'pending', NOW() - INTERVAL '2 hours'),

('Emily Brown', 'emily.brown@gmail.com', '555-321-0987', 'Cigna', 'Emergency - broken tooth', 'December 23, 2024', '9:00 AM', 'Patient: I broke my tooth!
Maya: I understand, let me help you right away. May I have your full name?
Patient: Emily Brown
Maya: And your email?
Patient: emily.brown@gmail.com', 'confirmed', NOW() - INTERVAL '3 days');

-- Verify inserts
SELECT * FROM appointments ORDER BY created_at DESC;
