-- Migration 009: Email OTP Verification System
-- Adds email_verified column to users and email_verification_codes table.

-- 1. Add email_verified column to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;

-- Backfill: mark all existing users as verified (registered before this feature)
UPDATE users SET email_verified = true WHERE email_verified IS NULL OR email_verified = false;

CREATE INDEX IF NOT EXISTS idx_users_email_verified
    ON users(email_verified) WHERE email_verified = false;

-- 2. OTP verification codes table
CREATE TABLE IF NOT EXISTS email_verification_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    code VARCHAR(6) NOT NULL,
    attempts INTEGER DEFAULT 0,
    max_attempts INTEGER DEFAULT 5,
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verification_codes_email
    ON email_verification_codes(email, expires_at) WHERE verified_at IS NULL;

ALTER TABLE email_verification_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_verification_codes" ON email_verification_codes
    FOR ALL TO service_role USING (true) WITH CHECK (true);
