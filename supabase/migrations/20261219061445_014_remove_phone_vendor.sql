-- ============================================================
-- Migration 014: phone numbers are no longer tied to one vendor
-- maya_number is the number that forwards a clinic's calls to Maya.
-- The clinic's own public number stays in clinic_locations.phone.
-- ============================================================

ALTER TABLE clinic_locations RENAME COLUMN twilio_number TO maya_number;
ALTER INDEX idx_clinic_locations_twilio RENAME TO idx_clinic_locations_maya_number;
ALTER TABLE clinic_locations DROP COLUMN twilio_number_sid;

-- Numbers bought in advance from the old vendor; never used.
DROP TABLE twilio_number_pool;
