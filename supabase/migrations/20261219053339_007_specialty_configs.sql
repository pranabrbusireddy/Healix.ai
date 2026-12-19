-- ============================================================
-- Migration 007: Multi-Specialty Configuration System
-- ============================================================
-- Adds specialty_configs table with templates for 9+ medical
-- specialties, and links organizations to their specialty.
-- ============================================================

-- ============================================
-- 1. SPECIALTY CONFIGS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS specialty_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    specialty_key VARCHAR(50) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'stethoscope',

    -- Clinical templates (JSONB for flexibility)
    chief_complaints JSONB DEFAULT '[]',
    vital_signs_template JSONB DEFAULT '[]',
    prescription_templates JSONB DEFAULT '[]',
    diagnosis_codes JSONB DEFAULT '[]',
    data_collection_fields JSONB DEFAULT '[]',

    -- Voice agent configuration
    voice_prompt_template TEXT,
    extraction_prompt_template TEXT,
    sample_reasons TEXT[] DEFAULT '{}',

    -- Email template overrides
    email_assistant_title VARCHAR(100) DEFAULT 'AI clinic assistant',

    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. LINK ORGANIZATIONS TO SPECIALTY
-- ============================================

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS specialty_key VARCHAR(50)
    REFERENCES specialty_configs(specialty_key) ON DELETE SET NULL;

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS specialty_display_name VARCHAR(100);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_specialty_configs_key ON specialty_configs(specialty_key);
CREATE INDEX IF NOT EXISTS idx_organizations_specialty ON organizations(specialty_key);

-- ============================================
-- 3. RLS POLICIES FOR SPECIALTY_CONFIGS
-- ============================================

ALTER TABLE specialty_configs ENABLE ROW LEVEL SECURITY;

-- Service role: full access
CREATE POLICY "service_specialty_configs" ON specialty_configs
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Anyone can read active specialties (for registration dropdown)
CREATE POLICY "public_read_specialty_configs" ON specialty_configs
    FOR SELECT TO anon, authenticated USING (is_active = true);

-- Only platform admins can modify
CREATE POLICY "admin_manage_specialty_configs" ON specialty_configs
    FOR ALL TO authenticated
    USING (is_platform_admin())
    WITH CHECK (is_platform_admin());

-- ============================================
-- 4. SEED SPECIALTY DATA
-- ============================================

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
