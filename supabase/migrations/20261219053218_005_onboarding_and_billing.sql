-- ============================================
-- HEALIX.AI — ONBOARDING & BILLING SCHEMA
-- Adds clinic lifecycle management, agent keys,
-- Twilio number pool, and billing integration.
-- ============================================

-- ============================================
-- 1. ADD COLUMNS TO ORGANIZATIONS
-- ============================================

-- Onboarding status
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'pending_setup'
    CHECK (status IN ('pending_setup', 'active', 'suspended', 'cancelled'));

-- Stripe billing fields
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS stripe_customer_id VARCHAR(255);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS billing_plan VARCHAR(50) DEFAULT 'free';
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS billing_status VARCHAR(30) DEFAULT 'none'
    CHECK (billing_status IN ('none', 'active', 'past_due', 'cancelled', 'trialing'));
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;

-- Activation tracking
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS activated_by UUID;

-- ============================================
-- 2. ADD COLUMNS TO CLINIC_LOCATIONS
-- ============================================

-- Agent key: secure token for Twilio webhook routing
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS agent_key VARCHAR(64) UNIQUE;

-- Twilio number management
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS twilio_number_sid VARCHAR(255);
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS webhook_configured BOOLEAN DEFAULT false;

-- Agent lifecycle status
ALTER TABLE clinic_locations ADD COLUMN IF NOT EXISTS agent_status VARCHAR(30) DEFAULT 'inactive'
    CHECK (agent_status IN ('inactive', 'provisioning', 'active', 'paused', 'error'));

-- ============================================
-- 3. ONBOARDING EVENTS (audit trail)
-- ============================================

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

-- ============================================
-- 4. TWILIO NUMBER POOL
-- ============================================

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

-- ============================================
-- 5. ADDITIONAL INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations(status);
CREATE INDEX IF NOT EXISTS idx_organizations_billing ON organizations(billing_status);
CREATE INDEX IF NOT EXISTS idx_organizations_stripe ON organizations(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_agent_key ON clinic_locations(agent_key);
CREATE INDEX IF NOT EXISTS idx_clinic_locations_agent_status ON clinic_locations(agent_status);

-- ============================================
-- 6. ENABLE RLS ON NEW TABLES
-- ============================================

ALTER TABLE onboarding_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE twilio_number_pool ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 7. RLS POLICIES
-- ============================================

-- Service role: full access
CREATE POLICY "service_onboarding_events" ON onboarding_events FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_twilio_number_pool" ON twilio_number_pool FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Authenticated: full access (platform admin checks happen at API layer)
CREATE POLICY "auth_onboarding_events" ON onboarding_events FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_twilio_number_pool" ON twilio_number_pool FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Anon: read-only for onboarding events (limited)
CREATE POLICY "anon_read_onboarding_events" ON onboarding_events FOR SELECT TO anon USING (true);
