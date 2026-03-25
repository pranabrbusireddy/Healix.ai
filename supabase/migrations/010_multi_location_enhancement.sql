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
