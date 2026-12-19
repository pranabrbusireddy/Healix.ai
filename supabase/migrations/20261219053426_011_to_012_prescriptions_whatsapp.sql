-- ============================================================
-- Migration 011: Prescriptions Table
-- Smart prescription system with A5 PDF generation support.
-- Links to patient_inquiries, organizations, clinic_locations.
-- WhatsApp delivery fields for Feature A integration.
-- ============================================================

CREATE TABLE IF NOT EXISTS prescriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,
    inquiry_id UUID REFERENCES patient_inquiries(id) ON DELETE SET NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,

    -- Doctor info
    doctor_name VARCHAR(255) NOT NULL,
    doctor_registration_no VARCHAR(100),
    doctor_qualification VARCHAR(255),

    -- Patient info
    patient_name VARCHAR(255) NOT NULL,
    patient_age VARCHAR(20),
    patient_gender VARCHAR(20),
    patient_phone VARCHAR(50),

    -- Clinical data
    diagnosis TEXT,
    chief_complaint TEXT,
    diagnosis_code VARCHAR(20),
    medications JSONB NOT NULL DEFAULT '[]',

    notes TEXT,
    follow_up_date DATE,

    -- Status
    status VARCHAR(30) DEFAULT 'draft'
        CHECK (status IN ('draft', 'finalized', 'sent', 'cancelled')),

    -- WhatsApp delivery tracking (for Feature A)
    whatsapp_sent BOOLEAN DEFAULT false,
    whatsapp_sent_at TIMESTAMPTZ,
    whatsapp_message_sid VARCHAR(255),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_prescriptions_org ON prescriptions(org_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_location ON prescriptions(location_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_inquiry ON prescriptions(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_created ON prescriptions(created_at DESC);

-- RLS
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_prescriptions" ON prescriptions
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "auth_prescriptions_select" ON prescriptions
    FOR SELECT TO authenticated
    USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_prescriptions_insert" ON prescriptions
    FOR INSERT TO authenticated
    WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_prescriptions_update" ON prescriptions
    FOR UPDATE TO authenticated
    USING (org_id = auth_user_org_id() OR is_platform_admin());

-- ============================================================
-- Migration 012: WhatsApp Logs Table
-- Tracks all WhatsApp messages (outbound + inbound) per location.
-- Links to patient_inquiries and prescriptions for context.
-- Stores estimated cost per message for billing visibility.
-- ============================================================

CREATE TABLE IF NOT EXISTS whatsapp_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES clinic_locations(id) ON DELETE CASCADE,

    -- Linkage (at most one set)
    inquiry_id UUID REFERENCES patient_inquiries(id) ON DELETE SET NULL,
    prescription_id UUID REFERENCES prescriptions(id) ON DELETE SET NULL,

    -- Message details
    direction VARCHAR(10) NOT NULL DEFAULT 'outbound'
        CHECK (direction IN ('outbound', 'inbound')),
    message_type VARCHAR(30) NOT NULL DEFAULT 'text'
        CHECK (message_type IN ('text', 'template', 'media', 'prescription_pdf')),
    to_number VARCHAR(50) NOT NULL,
    from_number VARCHAR(50) NOT NULL,
    body TEXT,
    media_url TEXT,

    -- Twilio tracking
    message_sid VARCHAR(255),
    status VARCHAR(30) DEFAULT 'queued'
        CHECK (status IN ('queued', 'sent', 'delivered', 'read', 'failed', 'received')),
    error_code VARCHAR(20),
    error_message TEXT,

    -- Cost tracking
    estimated_cost NUMERIC(8,4) DEFAULT 0,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_org ON whatsapp_logs(org_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_location ON whatsapp_logs(location_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_inquiry ON whatsapp_logs(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_prescription ON whatsapp_logs(prescription_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_created ON whatsapp_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_whatsapp_logs_message_sid ON whatsapp_logs(message_sid);

-- RLS
ALTER TABLE whatsapp_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_whatsapp_logs" ON whatsapp_logs
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE POLICY "auth_whatsapp_logs_select" ON whatsapp_logs
    FOR SELECT TO authenticated
    USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_whatsapp_logs_insert" ON whatsapp_logs
    FOR INSERT TO authenticated
    WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

