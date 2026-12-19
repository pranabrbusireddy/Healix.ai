-- ============================================================
-- Migration 013: Lock Down Direct Database Access
-- ============================================================
-- Closes holes left by 004-006 that let people reach data with
-- only the public anon key:
--   * a staff member could set their own role to platform_admin
--   * an anonymous visitor could insert a platform_admin user
--   * an anonymous visitor could read onboarding_events
--   * a staff member could change their org's plan or phone routing
--
-- Registration, billing, and location changes go through the
-- backend, which uses the service role and is not affected.
-- Safe to re-run.
-- ============================================================

-- -------- Policies: remove anonymous writes and leaks --------

DROP POLICY IF EXISTS "anon_insert_organizations" ON organizations;
DROP POLICY IF EXISTS "anon_insert_users" ON users;
DROP POLICY IF EXISTS "anon_insert_clinic_locations" ON clinic_locations;
DROP POLICY IF EXISTS "anon_select_users" ON users;
DROP POLICY IF EXISTS "anon_read_onboarding_events" ON onboarding_events;

-- -------- Policies: org and location edits are backend-only --------

DROP POLICY IF EXISTS "auth_orgs_update" ON organizations;
DROP POLICY IF EXISTS "auth_locations_update" ON clinic_locations;

-- -------- Users: only your own row (columns limited below) --------

DROP POLICY IF EXISTS "auth_users_update" ON users;
CREATE POLICY "auth_users_update" ON users
  FOR UPDATE TO authenticated
  USING (auth_id = auth.uid())
  WITH CHECK (auth_id = auth.uid());

-- -------- Security logs: no writing entries for another org --------

DROP POLICY IF EXISTS "auth_sec_logs_insert" ON security_logs;
CREATE POLICY "auth_sec_logs_insert" ON security_logs
  FOR INSERT TO authenticated
  WITH CHECK (org_id IS NULL OR org_id = auth_user_org_id() OR is_platform_admin());

-- -------- Helper functions: fixed search path, active users only --------

CREATE OR REPLACE FUNCTION auth_user_org_id()
RETURNS UUID AS $$
  SELECT org_id FROM public.users
  WHERE auth_id = auth.uid() AND active LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '';

CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_id = auth.uid() AND active AND role = 'platform_admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '';

-- -------- Grants: state exactly what each role may do --------
-- Policies decide which rows; grants decide which operations and columns.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

GRANT SELECT ON specialty_configs TO anon;

GRANT SELECT ON
  organizations, clinic_locations, users, patient_inquiries, call_logs,
  chat_logs, email_logs, voice_flow_configs, security_logs,
  onboarding_events, twilio_number_pool, specialty_configs,
  prescriptions, whatsapp_logs
TO authenticated;

GRANT INSERT ON
  patient_inquiries, call_logs, chat_logs, email_logs, voice_flow_configs,
  security_logs, onboarding_events, twilio_number_pool, specialty_configs,
  prescriptions, whatsapp_logs
TO authenticated;

GRANT UPDATE ON
  patient_inquiries, call_logs, voice_flow_configs, twilio_number_pool,
  specialty_configs, prescriptions
TO authenticated;

GRANT DELETE ON twilio_number_pool, specialty_configs TO authenticated;

-- The only users column the browser writes. Never role, org_id, or active.
GRANT UPDATE (last_login) ON users TO authenticated;
