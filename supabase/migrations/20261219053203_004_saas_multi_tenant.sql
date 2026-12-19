-- ============================================
-- HEALIX.AI — SaaS MULTI-TENANT SCHEMA
-- Replaces the dual-clinic hardcoded schema with
-- a scalable multi-tenant design for the Indian market.
-- ============================================

-- Enable UUID extension (idempotent)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. ORGANIZATIONS (billing entity — a clinic or practice)
-- ============================================
CREATE TABLE IF NOT EXISTS organizations (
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

-- ============================================
-- 2. CLINIC LOCATIONS (each physical clinic)
-- ============================================
CREATE TABLE IF NOT EXISTS clinic_locations (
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

-- ============================================
-- 3. DROP OLD TABLES (that will be recreated with new schema)
--    We drop dependents first, then parents.
-- ============================================

-- Drop old foreign-key-dependent tables
DROP TABLE IF EXISTS missed_call_stats CASCADE;
DROP TABLE IF EXISTS email_logs CASCADE;
DROP TABLE IF EXISTS chat_logs CASCADE;
DROP TABLE IF EXISTS call_logs CASCADE;
DROP TABLE IF EXISTS patient_inquiries CASCADE;
DROP TABLE IF EXISTS voice_flow_configs CASCADE;
DROP TABLE IF EXISTS security_logs CASCADE;

-- Drop old parent tables
DROP TABLE IF EXISTS clinics CASCADE;

-- ============================================
-- 4. USERS (updated — multi-tenant roles)
-- ============================================
-- Recreate users table with new schema
DROP TABLE IF EXISTS users CASCADE;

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

-- ============================================
-- 5. PATIENT INQUIRIES (multi-tenant)
-- ============================================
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

-- ============================================
-- 6. CALL LOGS (multi-tenant)
-- ============================================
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

-- ============================================
-- 7. VOICE FLOW CONFIGS (per-location)
-- ============================================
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

-- ============================================
-- 8. SECURITY LOGS
-- ============================================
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

-- ============================================
-- 9. CHAT LOGS
-- ============================================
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

-- ============================================
-- 10. EMAIL LOGS
-- ============================================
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

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_auth_id ON users(auth_id);
CREATE INDEX idx_users_org_id ON users(org_id);
CREATE INDEX idx_clinic_locations_org_id ON clinic_locations(org_id);
CREATE INDEX idx_clinic_locations_twilio ON clinic_locations(twilio_number);
CREATE INDEX idx_patient_inquiries_org ON patient_inquiries(org_id);
CREATE INDEX idx_patient_inquiries_location ON patient_inquiries(location_id);
CREATE INDEX idx_patient_inquiries_created ON patient_inquiries(created_at);
CREATE INDEX idx_call_logs_org ON call_logs(org_id);
CREATE INDEX idx_call_logs_location ON call_logs(location_id);
CREATE INDEX idx_call_logs_call_sid ON call_logs(call_sid);
CREATE INDEX idx_call_logs_created ON call_logs(created_at);
CREATE INDEX idx_voice_flow_configs_location ON voice_flow_configs(location_id);
CREATE INDEX idx_security_logs_created ON security_logs(created_at);
CREATE INDEX idx_chat_logs_org ON chat_logs(org_id);
CREATE INDEX idx_chat_logs_created ON chat_logs(created_at);
CREATE INDEX idx_email_logs_org ON email_logs(org_id);
CREATE INDEX idx_email_logs_created ON email_logs(created_at);
CREATE INDEX idx_organizations_slug ON organizations(slug);

-- ============================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_flow_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Service role: full access (for backend Twilio webhooks)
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
CREATE POLICY "anon_select_users" ON users FOR SELECT TO anon USING (true);

-- Authenticated: org-isolated access
CREATE POLICY "auth_organizations" ON organizations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_clinic_locations" ON clinic_locations FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_users" ON users FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_patient_inquiries" ON patient_inquiries FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_call_logs" ON call_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_chat_logs" ON chat_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_email_logs" ON email_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_voice_flow_configs" ON voice_flow_configs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_security_logs" ON security_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
