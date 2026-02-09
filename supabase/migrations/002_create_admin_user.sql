-- ============================================
-- CREATE MASTER ADMIN USER
-- Run this AFTER running 001_initial_schema.sql
-- ============================================

-- NOTE: This creates the user profile.
-- You must also create the auth user in Supabase Auth:
-- 1. Go to Authentication > Users
-- 2. Click "Add user"
-- 3. Email: ariaclinova@gmail.com
-- 4. Password: admin123
-- 5. Check "Auto Confirm User"

-- Insert master admin profile (use the auth_id from step above)
-- For now, we'll create without auth_id and update later
INSERT INTO users (
    email,
    username,
    first_name,
    last_name,
    role,
    clinic_ids,
    permissions,
    active
) VALUES (
    'ariaclinova@gmail.com',
    'master_admin',
    'Master',
    'Admin',
    'master_admin',
    ARRAY['reddington', 'belle_mead'],
    '{
        "canViewAllClinics": true,
        "canEditAllClinics": true,
        "canManageUsers": true,
        "canEditScripts": true,
        "canViewAnalytics": true
    }'::jsonb,
    true
) ON CONFLICT (email) DO UPDATE SET
    role = 'master_admin',
    clinic_ids = ARRAY['reddington', 'belle_mead'],
    permissions = '{
        "canViewAllClinics": true,
        "canEditAllClinics": true,
        "canManageUsers": true,
        "canEditScripts": true,
        "canViewAnalytics": true
    }'::jsonb,
    updated_at = NOW();
