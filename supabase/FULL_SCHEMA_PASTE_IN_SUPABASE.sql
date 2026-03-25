-- ============================================================
-- HEALIX.AI — COMPLETE DATABASE SCHEMA
-- Paste this entire file into Supabase SQL Editor and click RUN.
-- Combines migrations 004, 005, 006, 007, 008.
-- Fully idempotent — safe to re-run on a partially created DB.
-- ============================================================

-- CLEAN SLATE: Drop everything from any prior partial run
DROP TABLE IF EXISTS specialty_configs CASCADE;
DROP TABLE IF EXISTS twilio_number_pool CASCADE;
DROP TABLE IF EXISTS onboarding_events CASCADE;
DROP TABLE IF EXISTS email_logs CASCADE;
DROP TABLE IF EXISTS chat_logs CASCADE;
DROP TABLE IF EXISTS security_logs CASCADE;
DROP TABLE IF EXISTS voice_flow_configs CASCADE;
DROP TABLE IF EXISTS call_logs CASCADE;
DROP TABLE IF EXISTS patient_inquiries CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS clinic_locations CASCADE;
DROP TABLE IF EXISTS organizations CASCADE;
DROP TABLE IF EXISTS clinics CASCADE;
DROP TABLE IF EXISTS missed_call_stats CASCADE;

DROP FUNCTION IF EXISTS auth_user_org_id() CASCADE;
DROP FUNCTION IF EXISTS is_platform_admin() CASCADE;


-- ============================================================
-- MIGRATION 004: SaaS MULTI-TENANT SCHEMA
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ORGANIZATIONS (billing entity)
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    business_email VARCHAR(255) NOT NULL,
    city VARCHAR(100),
    state VARCHAR(100),
    num_locations INTEGER DEFAULT 1,
    plan VARCHAR(50) DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'professional', 'enterprise')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CLINIC LOCATIONS (each physical clinic)
CREATE TABLE clinic_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    twilio_number VARCHAR(50),
    notification_email VARCHAR(255),
    address TEXT,
    phone VARCHAR(50),
    pincode VARCHAR(10),
    ring_delay_seconds INTEGER DEFAULT 25,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(org_id, slug)
);

-- 3. USERS (multi-tenant roles)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    username VARCHAR(255) UNIQUE,
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    role VARCHAR(50) NOT NULL DEFAULT 'org_owner'
        CHECK (role IN ('platform_admin', 'org_owner', 'clinic_admin', 'staff')),
    org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    location_ids UUID[] DEFAULT '{}',
    preferred_language VARCHAR(10) DEFAULT 'en',
    permissions JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. PATIENT INQUIRIES (multi-tenant)
CREATE TABLE patient_inquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    email VARCHAR(255),
    phone_number VARCHAR(50),
    insurance_provider VARCHAR(255),
    reason_for_visit TEXT,
    preferred_language VARCHAR(10) DEFAULT 'en',
    call_id VARCHAR(255),
    call_source VARCHAR(50) DEFAULT 'voice',
    call_start_time TIMESTAMPTZ,
    call_end_time TIMESTAMPTZ,
    call_duration INTEGER DEFAULT 0,
    transcript JSONB DEFAULT '[]',
    recording_url TEXT,
    email_sent BOOLEAN DEFAULT false,
    email_sent_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'new'
        CHECK (status IN ('new', 'contacted', 'scheduled', 'cancelled')),
    is_test BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. CALL LOGS (multi-tenant)
CREATE TABLE call_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,
    call_sid VARCHAR(255),
    from_number VARCHAR(50),
    to_number VARCHAR(50),
    call_type VARCHAR(50) DEFAULT 'inbound',
    status VARCHAR(50),
    duration INTEGER DEFAULT 0,
    preferred_language VARCHAR(10) DEFAULT 'en',
    patient_data_collected BOOLEAN DEFAULT false,
    was_missed BOOLEAN DEFAULT false,
    was_answered_by_agent BOOLEAN DEFAULT false,
    recording_url TEXT,
    transcript JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. VOICE FLOW CONFIGS (per-location)
CREATE TABLE voice_flow_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID UNIQUE REFERENCES clinic_locations(id) ON DELETE CASCADE,
    system_instruction TEXT,
    voice_name VARCHAR(100) DEFAULT 'Kore',
    model VARCHAR(255) DEFAULT 'gemini-2.5-flash',
    supported_languages TEXT[] DEFAULT '{en,hi}',
    tools JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. SECURITY LOGS
CREATE TABLE security_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL,
    user_id UUID,
    username VARCHAR(255),
    email VARCHAR(255),
    org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    location_id UUID REFERENCES clinic_locations(id) ON DELETE SET NULL,
    ip_address VARCHAR(50),
    user_agent TEXT,
    success BOOLEAN DEFAULT true,
    failure_reason TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. CHAT LOGS
CREATE TABLE chat_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,
    session_id VARCHAR(255),
    messages JSONB DEFAULT '[]',
    patient_info JSONB DEFAULT '{}',
    inquiry_created BOOLEAN DEFAULT false,
    inquiry_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. EMAIL LOGS
CREATE TABLE email_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,
    recipient_email VARCHAR(255),
    subject VARCHAR(500),
    template VARCHAR(100),
    inquiry_id UUID,
    message_id VARCHAR(255),
    status VARCHAR(50) DEFAULT 'sent',
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES (004)
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_id);
CREATE INDEX IF NOT EXISTS idx_users_org_id ON users(org_id);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_org_id ON clinic_locations(org_id);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_twilio ON clinic_locations(twilio_number);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_org ON patient_inquiries(org_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_location ON patient_inquiries(location_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_created ON patient_inquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_call_logs_org ON call_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_location ON call_logs(location_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_call_sid ON call_logs(call_sid);
CREATE INDEX IF NOT EXISTS idx_call_logs_created ON call_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_voice_flow_configs_location ON voice_flow_configs(location_id);
CREATE INDEX IF NOT EXISTS idx_security_logs_created ON security_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_chat_logs_org ON chat_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_chat_logs_created ON chat_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_org ON email_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);

-- ENABLE ROW LEVEL SECURITY (004)
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_flow_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_logs ENABLE ROW LEVEL SECURITY;

-- RLS POLICIES (004) — service role: full access
CREATE POLICY "service_organizations" ON organizations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_clinic_locations" ON clinic_locations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_users" ON users FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_patient_inquiries" ON patient_inquiries FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_call_logs" ON call_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_chat_logs" ON chat_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_email_logs" ON email_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_voice_flow_configs" ON voice_flow_configs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_security_logs" ON security_logs FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Anon: insert-only for registration flow
CREATE POLICY "anon_insert_organizations" ON organizations FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_insert_users" ON users FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon_insert_clinic_locations" ON clinic_locations FOR INSERT TO anon WITH CHECK (true);

-- Temporary permissive authenticated policies (replaced by 006)
CREATE POLICY "auth_organizations" ON organizations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_clinic_locations" ON clinic_locations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_users" ON users FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_patient_inquiries" ON patient_inquiries FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_call_logs" ON call_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_chat_logs" ON chat_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_email_logs" ON email_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_voice_flow_configs" ON voice_flow_configs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_security_logs" ON security_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);


-- ============================================================
-- MIGRATION 005: ONBOARDING & BILLING
-- ============================================================

-- Add columns to organizations
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'pending_setup'
    CHECK (status IN ('pending_setup', 'active', 'suspended', 'cancelled'));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS billing_plan VARCHAR(50) DEFAULT 'free';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'none'
    CHECK (billing_status IN ('none', 'active', 'past_due', 'cancelled', 'trialing'));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS activated_by UUID;

-- Add columns to clinic_locations
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS agent_key VARCHAR(64) UNIQUE;
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS twilio_number_sid VARCHAR(255);
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS webhook_configured BOOLEAN DEFAULT false;
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS agent_status VARCHAR(30) DEFAULT 'inactive'
    CHECK (agent_status IN ('inactive', 'provisioning', 'active', 'paused', 'error'));

-- Onboarding events table
CREATE TABLE IF NOT EXISTS onboarding_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID REFERENCES clinic_locations(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL,
    performed_by UUID,
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_onboarding_events_org ON onboarding_events(org_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_events_created ON onboarding_events(created_at);

-- Twilio number pool
CREATE TABLE IF NOT EXISTS twilio_number_pool (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone_number VARCHAR(50) NOT NULL UNIQUE,
    twilio_sid VARCHAR(255) NOT NULL,
    country_code VARCHAR(5) DEFAULT 'US',
    region VARCHAR(100),
    capabilities JSONB DEFAULT '{"voice": true, "sms": true}',
    assigned_to_location UUID REFERENCES clinic_locations(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ,
    status VARCHAR(30) DEFAULT 'available'
        CHECK (status IN ('available', 'assigned', 'released')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_twilio_pool_status ON twilio_number_pool(status);
CREATE INDEX IF NOT EXISTS idx_twilio_pool_assigned ON twilio_number_pool(assigned_to_location);
CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations(status);
CREATE INDEX IF NOT EXISTS idx_organizations_billing ON organizations(billing_status);
CREATE INDEX IF NOT EXISTS idx_organizations_stripe ON organizations(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_agent_key ON clinic_locations(agent_key);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_agent_status ON clinic_locations(agent_status);

ALTER TABLE onboarding_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE twilio_number_pool ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_onboarding_events" ON onboarding_events FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_twilio_number_pool" ON twilio_number_pool FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "auth_onboarding_events" ON onboarding_events FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_twilio_number_pool" ON twilio_number_pool FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "anon_read_onboarding_events" ON onboarding_events FOR SELECT TO anon USING (true);


-- ============================================================
-- MIGRATION 006: FIX RLS POLICIES + PERFORMANCE INDEXES
-- ============================================================

-- Helper functions
CREATE OR REPLACE FUNCTION auth_user_org_id()
RETURNS UUID AS $$
  SELECT org_id FROM users WHERE auth_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'platform_admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Drop overly permissive authenticated policies
DROP POLICY IF EXISTS "auth_organizations" ON organizations;
DROP POLICY IF EXISTS "auth_clinic_locations" ON clinic_locations;
DROP POLICY IF EXISTS "auth_users" ON users;
DROP POLICY IF EXISTS "auth_patient_inquiries" ON patient_inquiries;
DROP POLICY IF EXISTS "auth_call_logs" ON call_logs;
DROP POLICY IF EXISTS "auth_chat_logs" ON chat_logs;
DROP POLICY IF EXISTS "auth_email_logs" ON email_logs;
DROP POLICY IF EXISTS "auth_voice_flow_configs" ON voice_flow_configs;
DROP POLICY IF EXISTS "auth_security_logs" ON security_logs;
DROP POLICY IF EXISTS "auth_onboarding_events" ON onboarding_events;
DROP POLICY IF EXISTS "auth_twilio_number_pool" ON twilio_number_pool;
DROP POLICY IF EXISTS "anon_select_users" ON users;

-- Organizations: users see own org, admins see all
CREATE POLICY "auth_orgs_select" ON organizations
  FOR SELECT TO authenticated
  USING (id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_orgs_update" ON organizations
  FOR UPDATE TO authenticated
  USING (id = auth_user_org_id() OR is_platform_admin());

-- Clinic Locations: org-scoped
CREATE POLICY "auth_locations_select" ON clinic_locations
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_locations_update" ON clinic_locations
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

-- Users: see users in same org or own profile
CREATE POLICY "auth_users_select" ON users
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR auth_id = auth.uid() OR is_platform_admin());

CREATE POLICY "auth_users_update" ON users
  FOR UPDATE TO authenticated
  USING (auth_id = auth.uid() OR is_platform_admin());

-- Patient Inquiries: org-scoped
CREATE POLICY "auth_inquiries_select" ON patient_inquiries
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_inquiries_insert" ON patient_inquiries
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_inquiries_update" ON patient_inquiries
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

-- Call Logs: org-scoped
CREATE POLICY "auth_call_logs_select" ON call_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_call_logs_insert" ON call_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_call_logs_update" ON call_logs
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

-- Chat Logs: org-scoped
CREATE POLICY "auth_chat_logs_select" ON chat_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_chat_logs_insert" ON chat_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

-- Email Logs: org-scoped
CREATE POLICY "auth_email_logs_select" ON email_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_email_logs_insert" ON email_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

-- Voice Flow Configs: read own org, write admin-only
CREATE POLICY "auth_vfc_select" ON voice_flow_configs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_vfc_insert" ON voice_flow_configs
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());

CREATE POLICY "auth_vfc_update" ON voice_flow_configs
  FOR UPDATE TO authenticated
  USING (is_platform_admin());

-- Security Logs: admin reads, any auth user can insert
CREATE POLICY "auth_sec_logs_select" ON security_logs
  FOR SELECT TO authenticated
  USING (is_platform_admin());

CREATE POLICY "auth_sec_logs_insert" ON security_logs
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Onboarding Events: org-scoped
CREATE POLICY "auth_onboarding_select" ON onboarding_events
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_onboarding_insert" ON onboarding_events
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());

-- Twilio Number Pool: admin-only
CREATE POLICY "auth_twilio_pool_select" ON twilio_number_pool
  FOR SELECT TO authenticated
  USING (is_platform_admin());

CREATE POLICY "auth_twilio_pool_insert" ON twilio_number_pool
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());

CREATE POLICY "auth_twilio_pool_update" ON twilio_number_pool
  FOR UPDATE TO authenticated
  USING (is_platform_admin());

CREATE POLICY "auth_twilio_pool_delete" ON twilio_number_pool
  FOR DELETE TO authenticated
  USING (is_platform_admin());

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_inquiries_org_loc_created
  ON patient_inquiries(org_id, location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_call_logs_org_loc_created
  ON call_logs(org_id, location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_email
  ON patient_inquiries(email);

CREATE INDEX IF NOT EXISTS idx_inquiries_phone
  ON patient_inquiries(phone_number);


-- ============================================================
-- MIGRATION 007: MULTI-SPECIALTY CONFIGURATION SYSTEM
-- ============================================================

CREATE TABLE IF NOT EXISTS specialty_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    specialty_key VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'stethoscope',
    chief_complaints JSONB DEFAULT '[]',
    vital_signs_template JSONB DEFAULT '[]',
    prescription_templates JSONB DEFAULT '[]',
    diagnosis_codes JSONB DEFAULT '[]',
    data_collection_fields JSONB DEFAULT '[]',
    voice_prompt_template TEXT,
    extraction_prompt_template TEXT,
    sample_reasons TEXT[] DEFAULT '{}',
    email_assistant_title VARCHAR(100) DEFAULT 'AI clinic assistant',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Link organizations to specialty
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS specialty_key VARCHAR(50)
    REFERENCES specialty_configs(specialty_key) ON DELETE SET NULL;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS specialty_display_name VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_specialty_configs_key ON specialty_configs(specialty_key);
CREATE INDEX IF NOT EXISTS idx_organizations_specialty ON organizations(specialty_key);

ALTER TABLE specialty_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_specialty_configs" ON specialty_configs
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "public_read_specialty_configs" ON specialty_configs
    FOR SELECT TO anon, authenticated USING (is_active = true);

CREATE POLICY "admin_manage_specialty_configs" ON specialty_configs
    FOR ALL TO authenticated
    USING (is_platform_admin())
    WITH CHECK (is_platform_admin());

-- Seed 9 specialties
INSERT INTO specialty_configs (specialty_key, display_name, description, icon, chief_complaints, vital_signs_template, prescription_templates, diagnosis_codes, data_collection_fields, voice_prompt_template, extraction_prompt_template, sample_reasons, email_assistant_title)
VALUES

-- DENTAL
('dental', 'Dental', 'General dentistry and oral health', 'tooth',
 '[
    "Toothache / tooth pain",
    "Bleeding gums",
    "Broken or chipped tooth",
    "Teeth cleaning / routine checkup",
    "Teeth whitening",
    "Cavity / filling needed",
    "Wisdom tooth pain",
    "Jaw pain / TMJ",
    "Orthodontic consultation",
    "Dental emergency"
 ]'::jsonb,
 '[]'::jsonb,
 '[
    {"name": "Pain Relief", "medications": ["Ibuprofen 400mg", "Acetaminophen 500mg"]},
    {"name": "Antibiotic", "medications": ["Amoxicillin 500mg", "Clindamycin 300mg"]},
    {"name": "Mouth Rinse", "medications": ["Chlorhexidine 0.12%"]}
 ]'::jsonb,
 '[
    {"code": "K02.9", "description": "Dental caries, unspecified"},
    {"code": "K04.0", "description": "Pulpitis"},
    {"code": "K05.1", "description": "Chronic gingivitis"},
    {"code": "K08.1", "description": "Loss of teeth due to extraction"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Dental Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Reason for Visit", "type": "text", "required": true},
    {"key": "last_dental_visit", "label": "Last Dental Visit", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers (English, Hindi, Tamil, Telugu, Malayalam, Urdu, Kannada, Bengali, Marathi, Gujarati, or Punjabi). Then continue in that language.

ROLE: You answer missed calls at a dental clinic. Your job is to collect patient information so the clinic can call them back. You do NOT book appointments or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number (confirm the number they are calling from)
3. Email address
4. Dental insurance provider (if any)
5. Reason for visit (e.g., toothache, cleaning, checkup, emergency)

TONE: Warm, professional, empathetic. Keep responses brief and conversational.

CLOSING: "Thank you! Our dental team will call you back within 24 hours to schedule your appointment."',
 'Extract patient information from this dental clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['toothache', 'cleaning', 'checkup', 'broken tooth', 'dental emergency'],
 'AI dental assistant'),

-- DERMATOLOGY
('dermatology', 'Dermatology', 'Skin, hair, and nail conditions', 'scan-face',
 '[
    "Acne / breakouts",
    "Skin rash or irritation",
    "Hair loss / thinning",
    "Eczema / dermatitis",
    "Psoriasis",
    "Mole or skin growth check",
    "Skin infection",
    "Cosmetic consultation",
    "Allergic reaction (skin)",
    "Nail disorder"
 ]'::jsonb,
 '[]'::jsonb,
 '[
    {"name": "Topical Steroid", "medications": ["Hydrocortisone 1%", "Betamethasone 0.05%"]},
    {"name": "Antibiotic Cream", "medications": ["Mupirocin 2%", "Fusidic acid 2%"]},
    {"name": "Antifungal", "medications": ["Clotrimazole 1%", "Terbinafine 1%"]}
 ]'::jsonb,
 '[
    {"code": "L70.0", "description": "Acne vulgaris"},
    {"code": "L20.9", "description": "Atopic dermatitis, unspecified"},
    {"code": "L40.0", "description": "Psoriasis vulgaris"},
    {"code": "L65.9", "description": "Nonscarring hair loss, unspecified"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Skin Concern", "type": "text", "required": true},
    {"key": "duration_of_symptoms", "label": "How long have you had this issue?", "type": "text", "required": false},
    {"key": "current_medications", "label": "Current skin medications", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at a dermatology clinic. Collect patient information for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. Skin concern / reason for visit
6. How long they have had the issue

CLOSING: "Thank you! Our dermatology team will call you back within 24 hours."',
 'Extract patient information from this dermatology clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, durationOfSymptoms, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['acne', 'rash', 'hair loss', 'mole check', 'skin irritation'],
 'AI dermatology assistant'),

-- OPHTHALMOLOGY
('ophthalmology', 'Ophthalmology', 'Eye care and vision', 'eye',
 '[
    "Blurred vision",
    "Eye pain or redness",
    "Routine eye exam",
    "Contact lens fitting",
    "Cataract consultation",
    "Glaucoma checkup",
    "Dry eyes",
    "Eye infection",
    "Floaters or flashes",
    "LASIK consultation"
 ]'::jsonb,
 '[
    {"name": "Visual Acuity", "unit": ""},
    {"name": "Intraocular Pressure", "unit": "mmHg"}
 ]'::jsonb,
 '[
    {"name": "Eye Drops", "medications": ["Artificial tears", "Timolol 0.5%", "Latanoprost 0.005%"]},
    {"name": "Antibiotic Eye Drops", "medications": ["Moxifloxacin 0.5%", "Tobramycin 0.3%"]}
 ]'::jsonb,
 '[
    {"code": "H52.1", "description": "Myopia"},
    {"code": "H25.9", "description": "Age-related cataract, unspecified"},
    {"code": "H40.1", "description": "Primary open-angle glaucoma"},
    {"code": "H04.1", "description": "Dry eye syndrome"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Vision Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Eye Concern", "type": "text", "required": true},
    {"key": "wears_glasses", "label": "Do you wear glasses or contacts?", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at an eye clinic. Collect patient information for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Vision insurance provider (if any)
5. Eye concern / reason for visit
6. Whether they wear glasses or contacts

CLOSING: "Thank you! Our ophthalmology team will call you back within 24 hours."',
 'Extract patient information from this eye clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, wearsGlasses, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['blurred vision', 'eye pain', 'eye exam', 'cataract', 'dry eyes'],
 'AI eye care assistant'),

-- ORTHOPEDICS
('orthopedics', 'Orthopedics', 'Bones, joints, and musculoskeletal system', 'bone',
 '[
    "Back pain",
    "Knee pain",
    "Shoulder injury",
    "Fracture / broken bone",
    "Joint replacement consultation",
    "Sports injury",
    "Arthritis",
    "Neck pain",
    "Hip pain",
    "Sprain or strain"
 ]'::jsonb,
 '[
    {"name": "Pain Scale", "unit": "0-10"},
    {"name": "Range of Motion", "unit": "degrees"}
 ]'::jsonb,
 '[
    {"name": "Pain Relief", "medications": ["Ibuprofen 400mg", "Diclofenac 50mg", "Acetaminophen 500mg"]},
    {"name": "Muscle Relaxant", "medications": ["Cyclobenzaprine 10mg", "Methocarbamol 500mg"]}
 ]'::jsonb,
 '[
    {"code": "M54.5", "description": "Low back pain"},
    {"code": "M17.1", "description": "Primary osteoarthritis, knee"},
    {"code": "M75.1", "description": "Rotator cuff syndrome"},
    {"code": "S82.0", "description": "Fracture of patella"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Pain/Injury Description", "type": "text", "required": true},
    {"key": "injury_date", "label": "When did the pain/injury start?", "type": "text", "required": false},
    {"key": "affected_area", "label": "Which body part is affected?", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at an orthopedic clinic. Collect patient information for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. Pain or injury description
6. Which body part is affected
7. When the pain/injury started

CLOSING: "Thank you! Our orthopedic team will call you back within 24 hours."',
 'Extract patient information from this orthopedic clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, affectedArea, injuryDate, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['back pain', 'knee pain', 'fracture', 'sports injury', 'joint pain'],
 'AI orthopedic assistant'),

-- PEDIATRICS
('pediatrics', 'Pediatrics', 'Child and adolescent healthcare', 'baby',
 '[
    "Fever / cold / flu",
    "Vaccination / immunization",
    "Well-child checkup",
    "Ear infection",
    "Allergies",
    "Stomach ache / vomiting",
    "Skin rash",
    "Growth concern",
    "Behavioral concern",
    "Asthma / breathing difficulty"
 ]'::jsonb,
 '[
    {"name": "Temperature", "unit": "°F"},
    {"name": "Weight", "unit": "kg"},
    {"name": "Height", "unit": "cm"}
 ]'::jsonb,
 '[
    {"name": "Fever Reducer", "medications": ["Acetaminophen (pediatric)", "Ibuprofen (pediatric)"]},
    {"name": "Antibiotic", "medications": ["Amoxicillin suspension", "Azithromycin suspension"]}
 ]'::jsonb,
 '[
    {"code": "J06.9", "description": "Acute upper respiratory infection"},
    {"code": "H66.9", "description": "Otitis media, unspecified"},
    {"code": "Z00.1", "description": "Routine child health examination"},
    {"code": "J45.2", "description": "Mild persistent asthma"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Child''s Symptoms", "type": "text", "required": true},
    {"key": "child_age", "label": "Child''s Age", "type": "text", "required": true},
    {"key": "child_name", "label": "Child''s Name", "type": "text", "required": true}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the parent/guardian prefers.

ROLE: You answer missed calls at a pediatric clinic. Collect information from the parent or guardian for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Parent/guardian full name
2. Phone number
3. Email address
4. Child''s name and age
5. Insurance provider (if any)
6. Child''s symptoms / reason for visit

CLOSING: "Thank you! Our pediatric team will call you back within 24 hours."',
 'Extract patient information from this pediatric clinic call transcript. Return a JSON object with: firstName (parent), lastName (parent), email, phone, insuranceProvider, reasonForVisit, childName, childAge, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['fever', 'vaccination', 'well-child checkup', 'ear infection', 'allergies'],
 'AI pediatric assistant'),

-- GYNECOLOGY
('gynecology', 'Gynecology & Obstetrics', 'Women''s reproductive health', 'heart-pulse',
 '[
    "Routine gynecological exam",
    "Pregnancy consultation",
    "Menstrual irregularities",
    "Pelvic pain",
    "Contraception consultation",
    "Fertility consultation",
    "Prenatal checkup",
    "PCOS symptoms",
    "Menopause symptoms",
    "Breast exam"
 ]'::jsonb,
 '[
    {"name": "Blood Pressure", "unit": "mmHg"},
    {"name": "Weight", "unit": "kg"}
 ]'::jsonb,
 '[
    {"name": "Prenatal Vitamins", "medications": ["Folic acid 5mg", "Iron supplement"]},
    {"name": "Hormonal", "medications": ["Oral contraceptive", "Progesterone 200mg"]}
 ]'::jsonb,
 '[
    {"code": "N92.0", "description": "Excessive menstruation"},
    {"code": "N80.0", "description": "Endometriosis of uterus"},
    {"code": "E28.2", "description": "Polycystic ovarian syndrome"},
    {"code": "Z34.0", "description": "Supervision of normal pregnancy"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Reason for Visit", "type": "text", "required": true},
    {"key": "last_period_date", "label": "Date of Last Period (approx)", "type": "text", "required": false},
    {"key": "is_pregnant", "label": "Currently pregnant?", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at a gynecology clinic. Collect patient information for callback. Do NOT diagnose or give medical advice. Be sensitive and respectful.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. Reason for visit
6. If relevant: whether they are currently pregnant

CLOSING: "Thank you! Our gynecology team will call you back within 24 hours."',
 'Extract patient information from this gynecology clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, isPregnant, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['routine exam', 'pregnancy', 'menstrual issues', 'pelvic pain', 'fertility'],
 'AI gynecology assistant'),

-- ENT
('ent', 'ENT (Otolaryngology)', 'Ear, nose, and throat conditions', 'ear',
 '[
    "Ear pain / infection",
    "Hearing loss",
    "Sinus infection / congestion",
    "Sore throat / tonsillitis",
    "Nosebleed",
    "Snoring / sleep apnea",
    "Voice hoarseness",
    "Vertigo / dizziness",
    "Tinnitus (ringing in ears)",
    "Allergy consultation"
 ]'::jsonb,
 '[]'::jsonb,
 '[
    {"name": "Decongestant", "medications": ["Pseudoephedrine 60mg", "Oxymetazoline nasal spray"]},
    {"name": "Antibiotic", "medications": ["Amoxicillin-clavulanate 625mg", "Azithromycin 500mg"]},
    {"name": "Steroid Spray", "medications": ["Fluticasone nasal spray", "Mometasone nasal spray"]}
 ]'::jsonb,
 '[
    {"code": "H66.9", "description": "Otitis media, unspecified"},
    {"code": "J32.9", "description": "Chronic sinusitis, unspecified"},
    {"code": "J03.9", "description": "Acute tonsillitis, unspecified"},
    {"code": "H93.1", "description": "Tinnitus"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "ENT Concern", "type": "text", "required": true},
    {"key": "duration_of_symptoms", "label": "Duration of symptoms", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at an ENT clinic. Collect patient information for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. ENT concern / reason for visit
6. How long they have had symptoms

CLOSING: "Thank you! Our ENT team will call you back within 24 hours."',
 'Extract patient information from this ENT clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, durationOfSymptoms, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['ear pain', 'sinus infection', 'sore throat', 'hearing loss', 'snoring'],
 'AI ENT assistant'),

-- GENERAL PRACTICE
('general_practice', 'General Practice', 'Primary care and family medicine', 'stethoscope',
 '[
    "Fever / cold / flu",
    "Annual physical / checkup",
    "Blood pressure management",
    "Diabetes management",
    "Vaccination",
    "Chest pain",
    "Fatigue / weakness",
    "Headache",
    "Stomach issues",
    "General health concern"
 ]'::jsonb,
 '[
    {"name": "Blood Pressure", "unit": "mmHg"},
    {"name": "Temperature", "unit": "°F"},
    {"name": "Heart Rate", "unit": "bpm"},
    {"name": "SpO2", "unit": "%"},
    {"name": "Weight", "unit": "kg"}
 ]'::jsonb,
 '[
    {"name": "Pain Relief", "medications": ["Paracetamol 500mg", "Ibuprofen 400mg"]},
    {"name": "Antibiotic", "medications": ["Amoxicillin 500mg", "Azithromycin 500mg"]},
    {"name": "Antihypertensive", "medications": ["Amlodipine 5mg", "Losartan 50mg"]}
 ]'::jsonb,
 '[
    {"code": "J06.9", "description": "Acute upper respiratory infection"},
    {"code": "I10", "description": "Essential hypertension"},
    {"code": "E11.9", "description": "Type 2 diabetes mellitus"},
    {"code": "Z00.0", "description": "General adult medical examination"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Reason for Visit", "type": "text", "required": true},
    {"key": "current_medications", "label": "Current Medications", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at a general practice clinic. Collect patient information for callback. Do NOT diagnose or give medical advice.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. Reason for visit
6. Any current medications

CLOSING: "Thank you! Our team will call you back within 24 hours."',
 'Extract patient information from this clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, currentMedications, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['fever', 'checkup', 'blood pressure', 'diabetes', 'vaccination'],
 'AI clinic assistant'),

-- CARDIOLOGY
('cardiology', 'Cardiology', 'Heart and cardiovascular system', 'heart',
 '[
    "Chest pain",
    "Shortness of breath",
    "High blood pressure",
    "Heart palpitations",
    "Irregular heartbeat",
    "Post-surgery follow-up",
    "Cholesterol management",
    "ECG / stress test",
    "Heart failure management",
    "Fainting / dizziness"
 ]'::jsonb,
 '[
    {"name": "Blood Pressure", "unit": "mmHg"},
    {"name": "Heart Rate", "unit": "bpm"},
    {"name": "SpO2", "unit": "%"}
 ]'::jsonb,
 '[
    {"name": "Blood Thinner", "medications": ["Aspirin 75mg", "Clopidogrel 75mg"]},
    {"name": "Beta Blocker", "medications": ["Metoprolol 25mg", "Atenolol 50mg"]},
    {"name": "Statin", "medications": ["Atorvastatin 20mg", "Rosuvastatin 10mg"]}
 ]'::jsonb,
 '[
    {"code": "I10", "description": "Essential hypertension"},
    {"code": "I25.1", "description": "Atherosclerotic heart disease"},
    {"code": "I48.9", "description": "Atrial fibrillation, unspecified"},
    {"code": "I50.9", "description": "Heart failure, unspecified"}
 ]'::jsonb,
 '[
    {"key": "insurance_provider", "label": "Insurance Provider", "type": "text", "required": false},
    {"key": "reason_for_visit", "label": "Heart/Cardiac Concern", "type": "text", "required": true},
    {"key": "current_medications", "label": "Current Heart Medications", "type": "text", "required": false},
    {"key": "family_history", "label": "Family history of heart disease?", "type": "text", "required": false}
 ]'::jsonb,
 'You are MAYA, the voice assistant for {clinic_name}{location_suffix}.

FIRST PRIORITY: Ask which language the patient prefers.

ROLE: You answer missed calls at a cardiology clinic. Collect patient information for callback. Do NOT diagnose or give medical advice. If the patient describes chest pain or emergency symptoms, advise them to call emergency services immediately.

COLLECT THIS INFORMATION:
1. Full name
2. Phone number
3. Email address
4. Insurance provider (if any)
5. Heart/cardiac concern
6. Current heart medications (if any)
7. Family history of heart disease

CLOSING: "Thank you! Our cardiology team will call you back within 24 hours."',
 'Extract patient information from this cardiology clinic call transcript. Return a JSON object with: firstName, lastName, email, phone, insuranceProvider, reasonForVisit, currentMedications, familyHistory, preferredLanguage (ISO code). If a field was not mentioned, use null.',
 ARRAY['chest pain', 'blood pressure', 'palpitations', 'shortness of breath', 'follow-up'],
 'AI cardiology assistant')

ON CONFLICT (specialty_key) DO NOTHING;


-- ============================================================
-- MIGRATION 008: AI CALL QUALITY SCORING
-- ============================================================

ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS quality_score JSONB DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_call_logs_quality_score
    ON call_logs USING GIN (quality_score);

COMMENT ON COLUMN call_logs.quality_score IS
    'AI-generated quality score: {data_completeness, professionalism, sentiment, summary}';


-- ============================================================
-- DONE! All tables, indexes, RLS policies, and seed data created.
-- ============================================================
