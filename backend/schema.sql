-- =============================================
-- Dental Voice Assistant - Supabase Schema
-- =============================================
-- This schema supports all agent operations:
-- - Name Agent: Patient identification and validation
-- - Insurance Agent: Insurance verification and storage
-- - Patient Agent: Patient records and history
-- - Scheduler Agent: Appointment tracking
-- - Orchestrator: Call flow and analytics
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- PATIENTS TABLE
-- =============================================
-- Stores comprehensive patient information
-- Used by: Name Agent, Patient Agent, Insurance Agent
CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Basic Information (Name Agent)
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    full_name TEXT GENERATED ALWAYS AS (first_name || ' ' || last_name) STORED,
    email TEXT UNIQUE,
    phone TEXT,
    
    -- Patient Classification
    is_new_patient BOOLEAN DEFAULT true,
    patient_status TEXT DEFAULT 'active' CHECK (patient_status IN ('active', 'inactive', 'archived')),
    
    -- Insurance Information (Insurance Agent)
    insurance_provider TEXT,
    insurance_policy_number TEXT,
    insurance_verified BOOLEAN DEFAULT false,
    insurance_verified_at TIMESTAMPTZ,
    
    -- External System Integration
    -- Reference to client's dental management system
    external_patient_id TEXT,
    external_system_name TEXT,
    external_system_synced_at TIMESTAMPTZ,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_contact_at TIMESTAMPTZ,
    
    -- Notes and flags
    notes TEXT,
    emergency_contact TEXT,
    emergency_phone TEXT,
    
    -- Soft delete
    deleted_at TIMESTAMPTZ
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(email);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(phone);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON patients(full_name);
CREATE INDEX IF NOT EXISTS idx_patients_external_id ON patients(external_patient_id);
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON patients(created_at DESC);

-- =============================================
-- CALLS TABLE
-- =============================================
-- Stores all call records with complete transcripts
-- Used by: Orchestrator, Dashboard Analytics
CREATE TABLE IF NOT EXISTS calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Patient Association
    patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
    
    -- Call Classification
    call_type TEXT CHECK (call_type IN ('emergency', 'checkup', 'consultation', 'general', 'unknown')),
    intent_detected TEXT, -- Raw intent from keyword detection
    
    -- Conversation Data
    -- JSONB format: [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
    transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
    
    -- AI-Generated Summary
    summary TEXT,
    sentiment TEXT CHECK (sentiment IN ('positive', 'neutral', 'negative', 'urgent')),
    
    -- Call Metadata
    duration_seconds INTEGER,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    
    -- Outcome tracking
    appointment_scheduled BOOLEAN DEFAULT false,
    appointment_id UUID, -- Reference to appointments table
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_notes TEXT,
    
    -- Agent Performance Metrics
    agent_handoffs INTEGER DEFAULT 0, -- Number of sub-agent transitions
    resolution_status TEXT CHECK (resolution_status IN ('resolved', 'pending', 'escalated', 'abandoned')),
    
    -- Audio Recording (if applicable)
    audio_file_url TEXT,
    audio_duration_seconds INTEGER,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_calls_patient_id ON calls(patient_id);
CREATE INDEX IF NOT EXISTS idx_calls_created_at ON calls(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_calls_call_type ON calls(call_type);
CREATE INDEX IF NOT EXISTS idx_calls_resolution ON calls(resolution_status);
CREATE INDEX IF NOT EXISTS idx_calls_appointment_scheduled ON calls(appointment_scheduled);

-- =============================================
-- APPOINTMENTS TABLE
-- =============================================
-- Tracks appointments (Calendly integration + local tracking)
-- Used by: Scheduler Agent, Dashboard
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Associations
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    call_id UUID REFERENCES calls(id) ON DELETE SET NULL,
    
    -- Appointment Details
    appointment_type TEXT CHECK (appointment_type IN ('checkup', 'emergency', 'consultation', 'follow_up', 'procedure')),
    scheduled_at TIMESTAMPTZ NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    
    -- Calendly Integration
    calendly_event_id TEXT UNIQUE,
    calendly_event_url TEXT,
    calendly_cancel_url TEXT,
    calendly_reschedule_url TEXT,
    
    -- Status Tracking
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show', 'rescheduled')),
    confirmed_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    
    -- Provider/Location
    provider_name TEXT,
    location TEXT,
    
    -- Reminders
    reminder_sent BOOLEAN DEFAULT false,
    reminder_sent_at TIMESTAMPTZ,
    
    -- Notes
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at ON appointments(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_calendly_id ON appointments(calendly_event_id);

-- =============================================
-- INSURANCE_PROVIDERS TABLE
-- =============================================
-- Master list of accepted insurance providers
-- Used by: Insurance Agent for validation
CREATE TABLE IF NOT EXISTS insurance_providers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    provider_name TEXT UNIQUE NOT NULL,
    provider_code TEXT UNIQUE,
    is_accepted BOOLEAN DEFAULT true,
    
    -- Contact Information
    phone TEXT,
    website TEXT,
    verification_url TEXT,
    
    -- Coverage Notes
    notes TEXT,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_insurance_providers_name ON insurance_providers(provider_name);
CREATE INDEX IF NOT EXISTS idx_insurance_providers_accepted ON insurance_providers(is_accepted);

-- =============================================
-- AGENT_INTERACTIONS TABLE
-- =============================================
-- Tracks which agents were involved in each call (for analytics)
-- Used by: Orchestrator for performance monitoring
CREATE TABLE IF NOT EXISTS agent_interactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    call_id UUID NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
    
    agent_type TEXT NOT NULL CHECK (agent_type IN ('orchestrator', 'name_agent', 'patient_agent', 'insurance_agent', 'scheduler_agent', 'knowledge_base')),
    
    -- Interaction Details
    action_taken TEXT, -- e.g., "verified_name", "checked_insurance", "scheduled_appointment"
    input_data JSONB,
    output_data JSONB,
    
    -- Performance Metrics
    processing_time_ms INTEGER,
    success BOOLEAN DEFAULT true,
    error_message TEXT,
    
    -- Sequence
    sequence_order INTEGER, -- Order in the call flow
    
    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_agent_interactions_call_id ON agent_interactions(call_id);
CREATE INDEX IF NOT EXISTS idx_agent_interactions_agent_type ON agent_interactions(agent_type);
CREATE INDEX IF NOT EXISTS idx_agent_interactions_created_at ON agent_interactions(created_at DESC);

-- =============================================
-- KNOWLEDGE_BASE TABLE
-- =============================================
-- Dental conditions, keywords, and responses
-- Used by: Knowledge Base Agent for keyword detection
CREATE TABLE IF NOT EXISTS knowledge_base (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Condition Information
    condition_name TEXT UNIQUE NOT NULL,
    category TEXT CHECK (category IN ('emergency', 'routine', 'cosmetic', 'general')),
    
    -- Keywords (for detection)
    -- Array of keywords associated with this condition
    keywords TEXT[] NOT NULL,
    
    -- Response Templates
    standard_response TEXT,
    emergency_response TEXT,
    
    -- Priority (for triage)
    priority_level INTEGER DEFAULT 5 CHECK (priority_level BETWEEN 1 AND 10), -- 1=highest, 10=lowest
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_knowledge_base_category ON knowledge_base(category);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_priority ON knowledge_base(priority_level);

-- GIN index for keyword search
CREATE INDEX IF NOT EXISTS idx_knowledge_base_keywords ON knowledge_base USING GIN (keywords);

-- =============================================
-- EXTERNAL_SYSTEMS TABLE
-- =============================================
-- Track integration with client dental management systems
-- Used by: Patient Agent for cross-system patient lookup
CREATE TABLE IF NOT EXISTS external_systems (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    system_name TEXT UNIQUE NOT NULL,
    system_type TEXT CHECK (system_type IN ('practice_management', 'ehr', 'scheduling', 'billing')),
    
    -- API Configuration
    api_endpoint TEXT,
    api_key_encrypted TEXT, -- Should be encrypted in production
    auth_type TEXT,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    last_sync_at TIMESTAMPTZ,
    sync_status TEXT CHECK (sync_status IN ('success', 'failed', 'pending', 'disabled')),
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- ANALYTICS VIEWS
-- =============================================

-- Dashboard Statistics View
CREATE OR REPLACE VIEW dashboard_stats AS
SELECT
    -- Total calls
    COUNT(DISTINCT c.id) as total_calls,
    
    -- New vs Existing Patients
    COUNT(DISTINCT CASE WHEN p.is_new_patient = true THEN c.id END) as new_patient_calls,
    COUNT(DISTINCT CASE WHEN p.is_new_patient = false THEN c.id END) as existing_patient_calls,
    
    -- Call Types
    COUNT(DISTINCT CASE WHEN c.call_type = 'emergency' THEN c.id END) as emergency_calls,
    COUNT(DISTINCT CASE WHEN c.call_type = 'checkup' THEN c.id END) as checkup_calls,
    
    -- Appointments
    COUNT(DISTINCT CASE WHEN c.appointment_scheduled = true THEN c.id END) as appointments_scheduled,
    
    -- Today's stats
    COUNT(DISTINCT CASE WHEN c.created_at::date = CURRENT_DATE THEN c.id END) as calls_today,
    
    -- This week
    COUNT(DISTINCT CASE WHEN c.created_at >= date_trunc('week', CURRENT_DATE) THEN c.id END) as calls_this_week
FROM calls c
LEFT JOIN patients p ON c.patient_id = p.id;

-- =============================================
-- FUNCTIONS & TRIGGERS
-- =============================================

-- Update updated_at timestamp automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to all tables with updated_at
CREATE TRIGGER update_patients_updated_at BEFORE UPDATE ON patients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_calls_updated_at BEFORE UPDATE ON calls
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_appointments_updated_at BEFORE UPDATE ON appointments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_insurance_providers_updated_at BEFORE UPDATE ON insurance_providers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_knowledge_base_updated_at BEFORE UPDATE ON knowledge_base
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_external_systems_updated_at BEFORE UPDATE ON external_systems
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================
-- SEED DATA - KNOWLEDGE BASE
-- =============================================
INSERT INTO knowledge_base (condition_name, category, keywords, priority_level, standard_response, emergency_response) VALUES
('Tooth Pain', 'emergency', ARRAY['pain', 'hurts', 'aching', 'throbbing', 'toothache', 'sore'], 2, 
    'I understand you have tooth pain. Let me help you schedule an appointment.', 
    'Tooth pain can be serious. I will prioritize getting you an appointment as soon as possible.'),
    
('Broken Tooth', 'emergency', ARRAY['broken', 'chipped', 'cracked', 'fractured', 'split'], 1,
    'A broken tooth needs immediate attention. Let me get you scheduled right away.',
    'A broken tooth is an emergency. I will find you the earliest available appointment.'),
    
('Bleeding', 'emergency', ARRAY['bleeding', 'blood', 'hemorrhage', 'won''t stop bleeding'], 1,
    'Bleeding from your mouth should be addressed promptly. Let me schedule you immediately.',
    'Uncontrolled bleeding is a dental emergency. Please apply gentle pressure and I will get you an emergency appointment.'),
    
('Regular Checkup', 'routine', ARRAY['checkup', 'cleaning', 'exam', 'routine visit', 'six month'], 7,
    'I can help you schedule your regular checkup and cleaning.',
    NULL),
    
('Whitening', 'cosmetic', ARRAY['whitening', 'bleaching', 'white teeth', 'stains', 'brighten'], 8,
    'I can help you schedule a consultation for teeth whitening.',
    NULL),
    
('Cavities', 'routine', ARRAY['cavity', 'cavities', 'filling', 'decay', 'hole in tooth'], 5,
    'Cavities should be treated promptly to prevent further decay. Let me schedule you an appointment.',
    NULL),
    
('Swelling', 'emergency', ARRAY['swollen', 'swelling', 'puffy', 'abscess', 'lump'], 2,
    'Swelling can indicate an infection. This should be examined soon.',
    'Facial swelling can be a serious infection. I will prioritize your appointment.'),
    
('Lost Crown/Filling', 'emergency', ARRAY['lost crown', 'crown fell off', 'lost filling', 'filling came out'], 3,
    'A lost crown or filling should be replaced promptly. Let me schedule you.',
    NULL)

ON CONFLICT (condition_name) DO NOTHING;

-- =============================================
-- ROW LEVEL SECURITY (RLS) - Optional
-- =============================================
-- Uncomment these if using Supabase RLS for multi-user access control

-- ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

-- CREATE POLICY "Public read access" ON patients FOR SELECT USING (true);
-- CREATE POLICY "Service role full access" ON patients FOR ALL USING (auth.role() = 'service_role');

-- =============================================
-- NOTES
-- =============================================
-- 1. Run this schema in your Supabase SQL Editor
-- 2. Update backend/.env with your Supabase credentials
-- 3. The schema supports all agent operations and dashboard analytics
-- 4. External system integration is prepared but needs API configuration
-- 5. Audio file URLs should point to secure storage (Supabase Storage recommended)
