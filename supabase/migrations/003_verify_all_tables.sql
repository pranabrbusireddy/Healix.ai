-- ============================================
-- MAYA DENTAL - TABLE VERIFICATION & FIXES
-- Run this in Supabase SQL Editor to ensure
-- all tables and columns are in place.
-- Safe to run multiple times (idempotent).
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    username VARCHAR(255) UNIQUE,
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    role VARCHAR(50) NOT NULL DEFAULT 'clinic_admin' CHECK (role IN ('master_admin', 'clinic_admin')),
    clinic_ids TEXT[] DEFAULT '{}',
    permissions JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CLINICS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS clinics (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    display_name VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    email_notification VARCHAR(255),
    twilio_number VARCHAR(50),
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PATIENT INQUIRIES
-- ============================================
CREATE TABLE IF NOT EXISTS patient_inquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) REFERENCES clinics(id),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    email VARCHAR(255),
    phone_number VARCHAR(50),
    insurance_provider VARCHAR(255),
    reason_for_visit TEXT,
    call_id VARCHAR(255),
    call_source VARCHAR(50) DEFAULT 'voice',
    call_start_time TIMESTAMPTZ,
    call_end_time TIMESTAMPTZ,
    call_duration INTEGER DEFAULT 0,
    transcript JSONB DEFAULT '[]',
    recording_url TEXT,
    email_sent BOOLEAN DEFAULT false,
    email_sent_at TIMESTAMPTZ,
    status VARCHAR(50) DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'cancelled')),
    is_test BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CALL LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS call_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) REFERENCES clinics(id),
    call_sid VARCHAR(255),
    from_number VARCHAR(50),
    to_number VARCHAR(50),
    call_type VARCHAR(50) DEFAULT 'inbound',
    status VARCHAR(50),
    duration INTEGER DEFAULT 0,
    was_missed BOOLEAN DEFAULT false,
    was_answered_by_agent BOOLEAN DEFAULT false,
    recording_url TEXT,
    transcript JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- MISSED CALL STATISTICS
-- ============================================
CREATE TABLE IF NOT EXISTS missed_call_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) REFERENCES clinics(id),
    date DATE NOT NULL,
    hour INTEGER,
    total_calls INTEGER DEFAULT 0,
    missed_calls INTEGER DEFAULT 0,
    answered_by_staff INTEGER DEFAULT 0,
    answered_by_agent INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(clinic_id, date, hour)
);

-- ============================================
-- VOICE FLOW CONFIGS
-- ============================================
CREATE TABLE IF NOT EXISTS voice_flow_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) UNIQUE REFERENCES clinics(id),
    system_instruction TEXT,
    voice_name VARCHAR(100) DEFAULT 'Kore',
    model VARCHAR(255) DEFAULT 'gemini-2.5-flash',
    tools JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SECURITY LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS security_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL,
    user_id UUID,
    username VARCHAR(255),
    email VARCHAR(255),
    clinic_id VARCHAR(50),
    ip_address VARCHAR(50),
    user_agent TEXT,
    success BOOLEAN DEFAULT true,
    failure_reason TEXT,
    metadata JSONB DEFAULT '{}',
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CHAT LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS chat_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) REFERENCES clinics(id),
    session_id VARCHAR(255),
    messages JSONB DEFAULT '[]',
    patient_info JSONB DEFAULT '{}',
    inquiry_created BOOLEAN DEFAULT false,
    inquiry_id UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- EMAIL LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) REFERENCES clinics(id),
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
-- ADD MISSING COLUMNS (safe - uses IF NOT EXISTS via DO blocks)
-- ============================================

-- Add message_id to email_logs if missing
DO $$ BEGIN
    ALTER TABLE email_logs ADD COLUMN message_id VARCHAR(255);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add timestamp to security_logs if missing
DO $$ BEGIN
    ALTER TABLE security_logs ADD COLUMN timestamp TIMESTAMPTZ DEFAULT NOW();
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add created_at to security_logs if missing (older schema only had timestamp)
DO $$ BEGIN
    ALTER TABLE security_logs ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add metadata to security_logs if missing
DO $$ BEGIN
    ALTER TABLE security_logs ADD COLUMN metadata JSONB DEFAULT '{}';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add email to security_logs if missing
DO $$ BEGIN
    ALTER TABLE security_logs ADD COLUMN email VARCHAR(255);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add recording_url to patient_inquiries if missing
DO $$ BEGIN
    ALTER TABLE patient_inquiries ADD COLUMN recording_url TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add is_test to patient_inquiries if missing
DO $$ BEGIN
    ALTER TABLE patient_inquiries ADD COLUMN is_test BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add call_type to call_logs if missing
DO $$ BEGIN
    ALTER TABLE call_logs ADD COLUMN call_type VARCHAR(50) DEFAULT 'inbound';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add was_missed to call_logs if missing
DO $$ BEGIN
    ALTER TABLE call_logs ADD COLUMN was_missed BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add was_answered_by_agent to call_logs if missing
DO $$ BEGIN
    ALTER TABLE call_logs ADD COLUMN was_answered_by_agent BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add recording_url to call_logs if missing
DO $$ BEGIN
    ALTER TABLE call_logs ADD COLUMN recording_url TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add display_name to clinics if missing
DO $$ BEGIN
    ALTER TABLE clinics ADD COLUMN display_name VARCHAR(255);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add email_notification to clinics if missing
DO $$ BEGIN
    ALTER TABLE clinics ADD COLUMN email_notification VARCHAR(255);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add twilio_number to clinics if missing
DO $$ BEGIN
    ALTER TABLE clinics ADD COLUMN twilio_number VARCHAR(50);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add inquiry_created to chat_logs if missing
DO $$ BEGIN
    ALTER TABLE chat_logs ADD COLUMN inquiry_created BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add inquiry_id to chat_logs if missing
DO $$ BEGIN
    ALTER TABLE chat_logs ADD COLUMN inquiry_id UUID;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add patient_info to chat_logs if missing
DO $$ BEGIN
    ALTER TABLE chat_logs ADD COLUMN patient_info JSONB DEFAULT '{}';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add template to email_logs if missing
DO $$ BEGIN
    ALTER TABLE email_logs ADD COLUMN template VARCHAR(100);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add subject to email_logs if missing
DO $$ BEGIN
    ALTER TABLE email_logs ADD COLUMN subject VARCHAR(500);
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_clinic ON patient_inquiries(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_created ON patient_inquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_status ON patient_inquiries(status);
CREATE INDEX IF NOT EXISTS idx_call_logs_clinic ON call_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_created ON call_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_call_logs_call_sid ON call_logs(call_sid);
CREATE INDEX IF NOT EXISTS idx_missed_call_stats_clinic_date ON missed_call_stats(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_security_logs_created ON security_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_security_logs_timestamp ON security_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_security_logs_event_type ON security_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_chat_logs_clinic ON chat_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_chat_logs_created ON chat_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_clinic ON email_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs(created_at);

-- ============================================
-- INSERT DEFAULT CLINICS (if not present)
-- ============================================
INSERT INTO clinics (id, name, display_name) VALUES
    ('reddington', 'Reddington Dental', 'Reddington Dental'),
    ('belle_mead', 'Belle Mead Dental', 'Belle Mead Dental')
ON CONFLICT (id) DO NOTHING;

-- ============================================
-- INSERT DEFAULT VOICE CONFIGS (if not present)
-- ============================================
INSERT INTO voice_flow_configs (clinic_id, system_instruction, voice_name) VALUES
    ('reddington', 'You are MAYA, the voice assistant for Reddington Dental.

Your role is to collect patient information when they call. You act as a safety net when the clinic staff cannot answer the phone.

ALWAYS COLLECT:
1. First Name
2. Last Name
3. Email Address
4. Phone Number
5. Insurance Provider
6. Reason for Visit

Be friendly, professional, and efficient. Thank them for calling and let them know the clinic will call them back within 24 hours.', 'Kore'),
    ('belle_mead', 'You are MAYA, the voice assistant for Belle Mead Dental.

Your role is to collect patient information when they call. You act as a safety net when the clinic staff cannot answer the phone.

ALWAYS COLLECT:
1. First Name
2. Last Name
3. Email Address
4. Phone Number
5. Insurance Provider
6. Reason for Visit

Be friendly, professional, and efficient. Thank them for calling and let them know the clinic will call them back within 24 hours.', 'Kore')
ON CONFLICT (clinic_id) DO NOTHING;

-- ============================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_flow_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE missed_call_stats ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES (drop and recreate to avoid conflicts)
-- ============================================

-- Authenticated user policies
DO $$ BEGIN CREATE POLICY "users_policy" ON users FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "clinics_policy" ON clinics FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "patient_inquiries_policy" ON patient_inquiries FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "call_logs_policy" ON call_logs FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "chat_logs_policy" ON chat_logs FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "email_logs_policy" ON email_logs FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "voice_flow_configs_policy" ON voice_flow_configs FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "security_logs_policy" ON security_logs FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "missed_call_stats_policy" ON missed_call_stats FOR ALL TO authenticated USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Service role policies
DO $$ BEGIN CREATE POLICY "service_users" ON users FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_clinics" ON clinics FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_patient_inquiries" ON patient_inquiries FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_call_logs" ON call_logs FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_chat_logs" ON chat_logs FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_email_logs" ON email_logs FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_voice_flow_configs" ON voice_flow_configs FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_security_logs" ON security_logs FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "service_missed_call_stats" ON missed_call_stats FOR ALL TO service_role USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Anon policies for backend webhook writes (Twilio callbacks use anon key)
DO $$ BEGIN CREATE POLICY "anon_insert_patient_inquiries" ON patient_inquiries FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_call_logs" ON call_logs FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_email_logs" ON email_logs FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_insert_security_logs" ON security_logs FOR INSERT TO anon WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_update_patient_inquiries" ON patient_inquiries FOR UPDATE TO anon USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_update_call_logs" ON call_logs FOR UPDATE TO anon USING (true) WITH CHECK (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_select_clinics" ON clinics FOR SELECT TO anon USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE POLICY "anon_select_voice_flow_configs" ON voice_flow_configs FOR SELECT TO anon USING (true); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================
-- VERIFICATION COMPLETE
-- ============================================
-- All tables, columns, indexes, and policies are now in place.
-- The application should be fully functional with Supabase.
