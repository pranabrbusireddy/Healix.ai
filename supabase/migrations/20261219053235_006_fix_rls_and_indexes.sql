-- ============================================================
-- Migration 006: Fix RLS Policies + Add Performance Indexes
-- ============================================================
-- Replaces the wide-open USING(true) authenticated policies
-- from migration 004 with proper org-scoped isolation.
-- ============================================================

-- -------- Helper Functions --------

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


-- -------- Drop overly permissive authenticated policies --------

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

-- Drop dangerous anon policies
DROP POLICY IF EXISTS "anon_select_users" ON users;


-- -------- Organizations: users see own org, admins see all --------

CREATE POLICY "auth_orgs_select" ON organizations
  FOR SELECT TO authenticated
  USING (id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_orgs_update" ON organizations
  FOR UPDATE TO authenticated
  USING (id = auth_user_org_id() OR is_platform_admin());


-- -------- Clinic Locations: org-scoped --------

CREATE POLICY "auth_locations_select" ON clinic_locations
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_locations_update" ON clinic_locations
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());


-- -------- Users: see users in same org or own profile --------

CREATE POLICY "auth_users_select" ON users
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR auth_id = auth.uid() OR is_platform_admin());

CREATE POLICY "auth_users_update" ON users
  FOR UPDATE TO authenticated
  USING (auth_id = auth.uid() OR is_platform_admin());


-- -------- Patient Inquiries: org-scoped --------

CREATE POLICY "auth_inquiries_select" ON patient_inquiries
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_inquiries_insert" ON patient_inquiries
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_inquiries_update" ON patient_inquiries
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());


-- -------- Call Logs: org-scoped --------

CREATE POLICY "auth_call_logs_select" ON call_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_call_logs_insert" ON call_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_call_logs_update" ON call_logs
  FOR UPDATE TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());


-- -------- Chat Logs: org-scoped --------

CREATE POLICY "auth_chat_logs_select" ON chat_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_chat_logs_insert" ON chat_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());


-- -------- Email Logs: org-scoped --------

CREATE POLICY "auth_email_logs_select" ON email_logs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_email_logs_insert" ON email_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id = auth_user_org_id() OR is_platform_admin());


-- -------- Voice Flow Configs: read own org, write admin-only --------

CREATE POLICY "auth_vfc_select" ON voice_flow_configs
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_vfc_insert" ON voice_flow_configs
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());

CREATE POLICY "auth_vfc_update" ON voice_flow_configs
  FOR UPDATE TO authenticated
  USING (is_platform_admin());


-- -------- Security Logs: admin reads, any auth user can insert --------

CREATE POLICY "auth_sec_logs_select" ON security_logs
  FOR SELECT TO authenticated
  USING (is_platform_admin());

CREATE POLICY "auth_sec_logs_insert" ON security_logs
  FOR INSERT TO authenticated
  WITH CHECK (true);


-- -------- Onboarding Events: org-scoped --------

CREATE POLICY "auth_onboarding_select" ON onboarding_events
  FOR SELECT TO authenticated
  USING (org_id = auth_user_org_id() OR is_platform_admin());

CREATE POLICY "auth_onboarding_insert" ON onboarding_events
  FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin());


-- -------- Twilio Number Pool: admin-only --------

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


-- -------- Performance Indexes --------

CREATE INDEX IF NOT EXISTS idx_inquiries_org_loc_created
  ON patient_inquiries(org_id, location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_call_logs_org_loc_created
  ON call_logs(org_id, location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_email
  ON patient_inquiries(email);

CREATE INDEX IF NOT EXISTS idx_inquiries_phone
  ON patient_inquiries(phone_number);

CREATE INDEX IF NOT EXISTS idx_call_logs_call_sid
  ON call_logs(call_sid);

CREATE INDEX IF NOT EXISTS idx_users_auth_id
  ON users(auth_id);

CREATE INDEX IF NOT EXISTS idx_users_org_id
  ON users(org_id);
