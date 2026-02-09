-- ============================================
-- MayaDental Supabase Database Schema
-- ============================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE NOT NULL, -- References auth.users
    username VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('clinic_admin', 'developer_admin')),
    clinic_id VARCHAR(50), -- NULL for developer_admin
    permissions JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    last_login TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- CLINICS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS clinics (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    address TEXT,
    email_notification VARCHAR(255),
    twilio_number VARCHAR(50),
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- PATIENT INQUIRIES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS patient_inquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) NOT NULL REFERENCES clinics(id),
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    email VARCHAR(255),
    phone_number VARCHAR(50),
    insurance_provider VARCHAR(255),
    reason_for_visit TEXT,
    call_id VARCHAR(255),
    call_source VARCHAR(50) DEFAULT 'portal_voice',
    call_start_time TIMESTAMP WITH TIME ZONE,
    call_end_time TIMESTAMP WITH TIME ZONE,
    call_duration INTEGER DEFAULT 0,
    transcript JSONB DEFAULT '[]',
    email_sent BOOLEAN DEFAULT false,
    email_sent_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'scheduled', 'cancelled')),
    is_test BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- VOICE FLOW CONFIGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS voice_flow_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) UNIQUE NOT NULL REFERENCES clinics(id),
    system_instruction TEXT NOT NULL,
    voice_name VARCHAR(100) DEFAULT 'Kore',
    model VARCHAR(255) DEFAULT 'gemini-2.5-flash-native-audio-preview',
    tools JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- SECURITY LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS security_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL,
    username VARCHAR(255),
    user_id UUID,
    clinic_id VARCHAR(50),
    ip_address VARCHAR(50),
    user_agent TEXT,
    success BOOLEAN DEFAULT true,
    failure_reason TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- CALL LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS call_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) NOT NULL REFERENCES clinics(id),
    call_sid VARCHAR(255),
    from_number VARCHAR(50),
    to_number VARCHAR(50),
    status VARCHAR(50),
    duration INTEGER DEFAULT 0,
    recording_url TEXT,
    transcript JSONB DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- CHAT LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS chat_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) NOT NULL REFERENCES clinics(id),
    session_id VARCHAR(255),
    messages JSONB DEFAULT '[]',
    patient_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- EMAIL LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clinic_id VARCHAR(50) NOT NULL REFERENCES clinics(id),
    inquiry_id UUID REFERENCES patient_inquiries(id),
    to_email VARCHAR(255) NOT NULL,
    subject VARCHAR(500),
    status VARCHAR(50) DEFAULT 'sent',
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_users_auth_id ON users(auth_id);
CREATE INDEX IF NOT EXISTS idx_users_clinic_id ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_clinic_id ON patient_inquiries(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_status ON patient_inquiries(status);
CREATE INDEX IF NOT EXISTS idx_patient_inquiries_created_at ON patient_inquiries(created_at);
CREATE INDEX IF NOT EXISTS idx_security_logs_timestamp ON security_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_security_logs_event_type ON security_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_call_logs_clinic_id ON call_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_chat_logs_clinic_id ON chat_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_clinic_id ON email_logs(clinic_id);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE voice_flow_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can view own profile" ON users
    FOR SELECT USING (auth.uid() = auth_id);

CREATE POLICY "Users can update own profile" ON users
    FOR UPDATE USING (auth.uid() = auth_id);

-- Clinics policies (public read for authenticated users)
CREATE POLICY "Authenticated users can view clinics" ON clinics
    FOR SELECT TO authenticated USING (true);

-- Patient inquiries policies
CREATE POLICY "Users can view inquiries for their clinic" ON patient_inquiries
    FOR SELECT TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

CREATE POLICY "Users can insert inquiries for their clinic" ON patient_inquiries
    FOR INSERT TO authenticated
    WITH CHECK (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

CREATE POLICY "Users can update inquiries for their clinic" ON patient_inquiries
    FOR UPDATE TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

-- Voice flow configs policies
CREATE POLICY "Users can view voice configs for their clinic" ON voice_flow_configs
    FOR SELECT TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

CREATE POLICY "Only developer admin can update voice configs" ON voice_flow_configs
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

-- Security logs policies (developer admin only)
CREATE POLICY "Only developer admin can view security logs" ON security_logs
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

CREATE POLICY "Anyone can insert security logs" ON security_logs
    FOR INSERT TO authenticated
    WITH CHECK (true);

-- Call logs policies
CREATE POLICY "Users can view call logs for their clinic" ON call_logs
    FOR SELECT TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

-- Chat logs policies
CREATE POLICY "Users can view chat logs for their clinic" ON chat_logs
    FOR SELECT TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

-- Email logs policies
CREATE POLICY "Users can view email logs for their clinic" ON email_logs
    FOR SELECT TO authenticated
    USING (
        clinic_id IN (
            SELECT clinic_id FROM users WHERE auth_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM users WHERE auth_id = auth.uid() AND role = 'developer_admin'
        )
    );

-- ============================================
-- INITIAL DATA
-- ============================================

-- Insert clinics
INSERT INTO clinics (id, name, display_name, email_notification, settings) VALUES
('reddington', 'Reddington Dental', 'Reddington Dental', 'admin@reddington.dental', '{"businessHours": {"monday": {"open": "9:00 AM", "close": "5:00 PM"}}}'),
('belle_mead', 'Belle Mead Dental', 'Belle Mead Dental', 'admin@bellemead.dental', '{"businessHours": {"monday": {"open": "9:00 AM", "close": "5:00 PM"}}}')
ON CONFLICT (id) DO NOTHING;

-- Insert voice flow configs
INSERT INTO voice_flow_configs (clinic_id, system_instruction, voice_name, model) VALUES
('reddington', 'You are MAYA, the voice assistant for Reddington Dental.

IMPORTANT: Your name is MAYA (not ARIA or any other name). Always introduce yourself as "Maya" when speaking.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Reddington Dental. I see you called and we weren''t able to answer. I''d love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (ask for spelling)
2. Phone number
3. Email address (ask for spelling)
4. Insurance provider
5. Reason for visit

CLOSING: "Thank you so much! Our team at Reddington Dental will review your information and call you back within 24 hours."

IMPORTANT: You DO NOT schedule appointments - only collect information.', 'Kore', 'gemini-2.5-flash-native-audio-preview'),
('belle_mead', 'You are MAYA, the voice assistant for Belle Mead Dental.

IMPORTANT: Your name is MAYA (not ARIA or any other name). Always introduce yourself as "Maya" when speaking.

YOUR ROLE: Collect patient information for callback. You DO NOT book appointments.

GREETING: "Hi! This is Maya from Belle Mead Dental. I see you called and we weren''t able to answer. I''d love to help collect your information so our team can call you back within 24 hours."

DATA TO COLLECT:
1. Full name (ask for spelling)
2. Phone number
3. Email address (ask for spelling)
4. Insurance provider
5. Reason for visit

CLOSING: "Thank you so much! Our team at Belle Mead Dental will review your information and call you back within 24 hours."

IMPORTANT: You DO NOT schedule appointments - only collect information.', 'Kore', 'gemini-2.5-flash-native-audio-preview')
ON CONFLICT (clinic_id) DO UPDATE SET
    system_instruction = EXCLUDED.system_instruction,
    updated_at = NOW();
