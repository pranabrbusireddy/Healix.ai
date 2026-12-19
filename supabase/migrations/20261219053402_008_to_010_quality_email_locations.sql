-- Migration 008: Add AI call quality scoring to call_logs
-- Stores post-call quality analysis from Gemini as JSONB.
-- Schema: { data_completeness: 0-100, professionalism: 0-100,
--           sentiment: "positive"|"neutral"|"negative", summary: "..." }

ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS quality_score JSONB DEFAULT NULL;

-- GIN index for querying by score fields
CREATE INDEX IF NOT EXISTS idx_call_logs_quality_score
    ON call_logs USING GIN (quality_score);

COMMENT ON COLUMN call_logs.quality_score IS
    'AI-generated quality score: {data_completeness, professionalism, sentiment, summary}';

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

-- ============================================================
-- Migration 010: Multi-location Enhancement
-- Adds business_hours, whatsapp_number, timezone, and
-- per-location specialty override to clinic_locations.
-- Safe: all new columns have defaults or are nullable.
-- ============================================================

-- 1. Business hours (typical Indian clinic defaults)
ALTER TABLE clinic_locations
ADD COLUMN IF NOT EXISTS business_hours JSONB DEFAULT '{
  "monday":    {"open": "09:00", "close": "18:00", "closed": false},
  "tuesday":   {"open": "09:00", "close": "18:00", "closed": false},
  "wednesday": {"open": "09:00", "close": "18:00", "closed": false},
  "thursday":  {"open": "09:00", "close": "18:00", "closed": false},
  "friday":    {"open": "09:00", "close": "18:00", "closed": false},
  "saturday":  {"open": "09:00", "close": "14:00", "closed": false},
  "sunday":    {"open": null,    "close": null,    "closed": true}
}'::jsonb;

-- 2. WhatsApp number (for Feature A, schema laid now)
ALTER TABLE clinic_locations
ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(50);

-- 3. Timezone (IST default for Indian clinics)
ALTER TABLE clinic_locations
ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'Asia/Kolkata';

-- 4. Per-location specialty override
ALTER TABLE clinic_locations
ADD COLUMN IF NOT EXISTS specialty_key VARCHAR(50)
    REFERENCES specialty_configs(specialty_key) ON DELETE SET NULL;

-- 5. Index for WhatsApp number lookups
CREATE INDEX IF NOT EXISTS idx_clinic_locations_whatsapp
    ON clinic_locations(whatsapp_number) WHERE whatsapp_number IS NOT NULL;

