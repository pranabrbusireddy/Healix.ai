import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Plus, Trash2, Save, CheckCircle } from 'lucide-react';
import { createPrescription, updatePrescription, getSpecialtyTemplates } from '../services/prescriptionService';

const EMPTY_MED = { name: '', dosage: '', frequency: '', duration: '', instructions: '' };

/**
 * PrescriptionForm
 * Modal form for creating/editing a prescription.
 * Props: { inquiry?, prescription?, onSuccess, onClose, locationId, orgId, specialtyKey }
 */
export default function PrescriptionForm({ inquiry, prescription, onSuccess, onClose, locationId, orgId, specialtyKey }) {
    const { authenticatedFetch } = useAuth();
    const { theme } = useTheme();
    const modalRef = useRef(null);

    // Templates from specialty_configs
    const [templates, setTemplates] = useState(null);

    // Doctor fields — persist in localStorage for convenience
    const [doctorName, setDoctorName] = useState('');
    const [doctorRegNo, setDoctorRegNo] = useState('');
    const [doctorQual, setDoctorQual] = useState('');

    // Patient fields
    const [patientName, setPatientName] = useState('');
    const [patientAge, setPatientAge] = useState('');
    const [patientGender, setPatientGender] = useState('');
    const [patientPhone, setPatientPhone] = useState('');

    // Clinical fields
    const [chiefComplaint, setChiefComplaint] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [diagnosisCode, setDiagnosisCode] = useState('');
    const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
    const [notes, setNotes] = useState('');
    const [followUpDate, setFollowUpDate] = useState('');

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    // Load saved doctor info from localStorage
    useEffect(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('healix_doctor_info') || '{}');
            if (saved.doctorName) setDoctorName(saved.doctorName);
            if (saved.doctorRegNo) setDoctorRegNo(saved.doctorRegNo);
            if (saved.doctorQual) setDoctorQual(saved.doctorQual);
        } catch { /* ignore */ }
    }, []);

    // Pre-fill from inquiry
    useEffect(() => {
        if (inquiry) {
            const name = [inquiry.firstName, inquiry.lastName].filter(Boolean).join(' ');
            setPatientName(name);
            setPatientPhone(inquiry.phoneNumber || '');
            setChiefComplaint(inquiry.reasonForVisit || '');
        }
    }, [inquiry]);

    // Pre-fill from existing prescription (edit mode)
    useEffect(() => {
        if (prescription) {
            setDoctorName(prescription.doctor_name || '');
            setDoctorRegNo(prescription.doctor_registration_no || '');
            setDoctorQual(prescription.doctor_qualification || '');
            setPatientName(prescription.patient_name || '');
            setPatientAge(prescription.patient_age || '');
            setPatientGender(prescription.patient_gender || '');
            setPatientPhone(prescription.patient_phone || '');
            setChiefComplaint(prescription.chief_complaint || '');
            setDiagnosis(prescription.diagnosis || '');
            setDiagnosisCode(prescription.diagnosis_code || '');
            setMedications(prescription.medications?.length ? prescription.medications : [{ ...EMPTY_MED }]);
            setNotes(prescription.notes || '');
            setFollowUpDate(prescription.follow_up_date || '');
        }
    }, [prescription]);

    // Fetch specialty templates
    useEffect(() => {
        if (!specialtyKey) return;
        getSpecialtyTemplates(specialtyKey, authenticatedFetch)
            .then(setTemplates)
            .catch(() => {});
    }, [specialtyKey, authenticatedFetch]);

    // Close on Escape
    useEffect(() => {
        const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', handleKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', handleKey);
            document.body.style.overflow = '';
        };
    }, [onClose]);

    // Medication helpers
    const addMedication = () => setMedications(prev => [...prev, { ...EMPTY_MED }]);
    const removeMedication = (idx) => setMedications(prev => prev.filter((_, i) => i !== idx));
    const updateMedication = (idx, field, value) => {
        setMedications(prev => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
    };

    // Apply template
    const applyTemplate = (template) => {
        const newMeds = template.medications.map(name => ({
            name,
            dosage: '1 tablet',
            frequency: '',
            duration: '',
            instructions: '',
        }));
        setMedications(newMeds);
    };

    // Save
    const handleSave = async (status) => {
        setError('');
        if (!doctorName.trim()) { setError('Doctor name is required'); return; }
        if (!patientName.trim()) { setError('Patient name is required'); return; }
        if (medications.every(m => !m.name.trim())) { setError('At least one medication is required'); return; }

        // Persist doctor info
        localStorage.setItem('healix_doctor_info', JSON.stringify({
            doctorName, doctorRegNo: doctorRegNo, doctorQual: doctorQual,
        }));

        const payload = {
            locationId,
            orgId,
            inquiryId: inquiry?.id || prescription?.inquiry_id || undefined,
            doctorName: doctorName.trim(),
            doctorRegistrationNo: doctorRegNo.trim() || undefined,
            doctorQualification: doctorQual.trim() || undefined,
            patientName: patientName.trim(),
            patientAge: patientAge.trim() || undefined,
            patientGender: patientGender.trim() || undefined,
            patientPhone: patientPhone.trim() || undefined,
            chiefComplaint: chiefComplaint.trim() || undefined,
            diagnosis: diagnosis.trim() || undefined,
            diagnosisCode: diagnosisCode.trim() || undefined,
            medications: medications.filter(m => m.name.trim()),
            notes: notes.trim() || undefined,
            followUpDate: followUpDate || undefined,
            status,
        };

        setSaving(true);
        try {
            if (prescription) {
                await updatePrescription(prescription.id, payload, authenticatedFetch);
            } else {
                await createPrescription(payload, authenticatedFetch);
            }
            onSuccess?.();
            onClose();
        } catch (e) {
            setError(e.message || 'Failed to save');
        } finally {
            setSaving(false);
        }
    };

    const inputStyle = {
        width: '100%',
        padding: '0.5rem 0.75rem',
        borderRadius: '0.5rem',
        fontSize: '0.875rem',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff',
        color: theme.textPrimary,
        outline: 'none',
    };

    const labelStyle = {
        display: 'block',
        fontSize: '0.75rem',
        fontWeight: 600,
        color: theme.textMuted,
        marginBottom: '0.25rem',
        textTransform: 'uppercase',
        letterSpacing: '0.03em',
    };

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            {/* Backdrop */}
            <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />

            {/* Modal */}
            <div
                ref={modalRef}
                style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: '800px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    borderRadius: '1rem',
                    background: theme.name === 'dark' ? '#1a1a2e' : '#ffffff',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                    boxShadow: '0 25px 50px rgba(0,0,0,0.3)',
                }}
            >
                {/* Header */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '1.25rem 1.5rem',
                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: theme.textPrimary, margin: 0 }}>
                        {prescription ? 'Edit Prescription' : 'New Prescription'}
                    </h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.textMuted, padding: '0.25rem' }}>
                        <X size={20} />
                    </button>
                </div>

                <div style={{ padding: '1.25rem 1.5rem' }}>
                    {error && (
                        <div style={{
                            padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '0.5rem',
                            background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.875rem',
                        }}>
                            {error}
                        </div>
                    )}

                    {/* Doctor Info */}
                    <SectionTitle text="Doctor Information" theme={theme} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                        <div>
                            <label style={labelStyle}>Doctor Name *</label>
                            <input style={inputStyle} value={doctorName} onChange={e => setDoctorName(e.target.value)} placeholder="Dr. Full Name" />
                        </div>
                        <div>
                            <label style={labelStyle}>Registration No</label>
                            <input style={inputStyle} value={doctorRegNo} onChange={e => setDoctorRegNo(e.target.value)} placeholder="MCI-12345" />
                        </div>
                        <div>
                            <label style={labelStyle}>Qualification</label>
                            <input style={inputStyle} value={doctorQual} onChange={e => setDoctorQual(e.target.value)} placeholder="BDS, MDS" />
                        </div>
                    </div>

                    {/* Patient Info */}
                    <SectionTitle text="Patient Information" theme={theme} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                        <div style={{ gridColumn: 'span 2' }}>
                            <label style={labelStyle}>Patient Name *</label>
                            <input style={inputStyle} value={patientName} onChange={e => setPatientName(e.target.value)} placeholder="Full Name" />
                        </div>
                        <div>
                            <label style={labelStyle}>Age</label>
                            <input style={inputStyle} value={patientAge} onChange={e => setPatientAge(e.target.value)} placeholder="32" />
                        </div>
                        <div>
                            <label style={labelStyle}>Gender</label>
                            <select style={inputStyle} value={patientGender} onChange={e => setPatientGender(e.target.value)}>
                                <option value="">Select</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                        <div>
                            <label style={labelStyle}>Phone</label>
                            <input style={inputStyle} value={patientPhone} onChange={e => setPatientPhone(e.target.value)} placeholder="+91..." />
                        </div>
                    </div>

                    {/* Clinical */}
                    <SectionTitle text="Clinical Details" theme={theme} />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
                        <div>
                            <label style={labelStyle}>Chief Complaint</label>
                            <input
                                style={inputStyle}
                                value={chiefComplaint}
                                onChange={e => setChiefComplaint(e.target.value)}
                                placeholder="e.g. Toothache"
                                list="complaints-list"
                            />
                            {templates?.chiefComplaints?.length > 0 && (
                                <datalist id="complaints-list">
                                    {templates.chiefComplaints.map((c, i) => <option key={i} value={c} />)}
                                </datalist>
                            )}
                        </div>
                        <div>
                            <label style={labelStyle}>Diagnosis</label>
                            <input style={inputStyle} value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="e.g. Acute pharyngitis" />
                        </div>
                    </div>
                    <div style={{ marginBottom: '1.25rem' }}>
                        <label style={labelStyle}>Diagnosis Code (ICD-10)</label>
                        <input
                            style={{ ...inputStyle, maxWidth: '250px' }}
                            value={diagnosisCode}
                            onChange={e => setDiagnosisCode(e.target.value)}
                            placeholder="e.g. K02.9"
                            list="diag-codes-list"
                        />
                        {templates?.diagnosisCodes?.length > 0 && (
                            <datalist id="diag-codes-list">
                                {templates.diagnosisCodes.map((d, i) => (
                                    <option key={i} value={d.code} label={`${d.code} - ${d.description}`} />
                                ))}
                            </datalist>
                        )}
                    </div>

                    {/* Medication Templates */}
                    {templates?.prescriptionTemplates?.length > 0 && (
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={labelStyle}>Quick Templates</label>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                {templates.prescriptionTemplates.map((t, i) => (
                                    <button
                                        key={i}
                                        onClick={() => applyTemplate(t)}
                                        style={{
                                            padding: '0.35rem 0.75rem',
                                            borderRadius: '9999px',
                                            fontSize: '0.75rem',
                                            fontWeight: 500,
                                            border: `1px solid ${theme.accentPrimary}40`,
                                            background: `${theme.accentPrimary}10`,
                                            color: theme.accentPrimary,
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {t.name}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Medications */}
                    <SectionTitle text="Medications *" theme={theme} />
                    {medications.map((med, idx) => (
                        <div
                            key={idx}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: '2fr 1fr 1.5fr 1fr 2fr auto',
                                gap: '0.5rem',
                                marginBottom: '0.5rem',
                                alignItems: 'end',
                            }}
                        >
                            <div>
                                {idx === 0 && <label style={labelStyle}>Medication</label>}
                                <input style={inputStyle} value={med.name} onChange={e => updateMedication(idx, 'name', e.target.value)} placeholder="Ibuprofen 400mg" />
                            </div>
                            <div>
                                {idx === 0 && <label style={labelStyle}>Dosage</label>}
                                <input style={inputStyle} value={med.dosage} onChange={e => updateMedication(idx, 'dosage', e.target.value)} placeholder="1 tablet" />
                            </div>
                            <div>
                                {idx === 0 && <label style={labelStyle}>Frequency</label>}
                                <input style={inputStyle} value={med.frequency} onChange={e => updateMedication(idx, 'frequency', e.target.value)} placeholder="Twice daily" />
                            </div>
                            <div>
                                {idx === 0 && <label style={labelStyle}>Duration</label>}
                                <input style={inputStyle} value={med.duration} onChange={e => updateMedication(idx, 'duration', e.target.value)} placeholder="5 days" />
                            </div>
                            <div>
                                {idx === 0 && <label style={labelStyle}>Instructions</label>}
                                <input style={inputStyle} value={med.instructions} onChange={e => updateMedication(idx, 'instructions', e.target.value)} placeholder="Take with food" />
                            </div>
                            <button
                                onClick={() => removeMedication(idx)}
                                disabled={medications.length === 1}
                                style={{
                                    background: 'none',
                                    border: 'none',
                                    cursor: medications.length === 1 ? 'default' : 'pointer',
                                    color: medications.length === 1 ? theme.textMuted + '40' : '#dc2626',
                                    padding: '0.5rem',
                                    marginBottom: '0.1rem',
                                }}
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    ))}
                    <button
                        onClick={addMedication}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '0.35rem',
                            padding: '0.4rem 0.75rem', borderRadius: '0.5rem',
                            fontSize: '0.8rem', fontWeight: 500,
                            border: `1px dashed ${theme.textMuted}40`,
                            background: 'transparent', color: theme.accentPrimary,
                            cursor: 'pointer', marginTop: '0.25rem', marginBottom: '1.25rem',
                        }}
                    >
                        <Plus size={14} /> Add Medication
                    </button>

                    {/* Notes & Follow-up */}
                    <SectionTitle text="Notes & Follow-up" theme={theme} />
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem', marginBottom: '1.5rem' }}>
                        <div>
                            <label style={labelStyle}>Notes</label>
                            <textarea
                                style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }}
                                value={notes}
                                onChange={e => setNotes(e.target.value)}
                                placeholder="Additional notes..."
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Follow-up Date</label>
                            <input type="date" style={inputStyle} value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} />
                        </div>
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                        <button
                            onClick={onClose}
                            disabled={saving}
                            style={{
                                padding: '0.6rem 1.25rem', borderRadius: '0.5rem',
                                fontSize: '0.875rem', fontWeight: 500,
                                border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
                                background: 'transparent', color: theme.textPrimary,
                                cursor: 'pointer',
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => handleSave('draft')}
                            disabled={saving}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.35rem',
                                padding: '0.6rem 1.25rem', borderRadius: '0.5rem',
                                fontSize: '0.875rem', fontWeight: 500,
                                border: `1px solid ${theme.accentPrimary}`,
                                background: 'transparent', color: theme.accentPrimary,
                                cursor: 'pointer', opacity: saving ? 0.6 : 1,
                            }}
                        >
                            <Save size={16} /> Save Draft
                        </button>
                        <button
                            onClick={() => handleSave('finalized')}
                            disabled={saving}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.35rem',
                                padding: '0.6rem 1.25rem', borderRadius: '0.5rem',
                                fontSize: '0.875rem', fontWeight: 600,
                                border: 'none',
                                background: theme.accentPrimary, color: '#fff',
                                cursor: 'pointer', opacity: saving ? 0.6 : 1,
                            }}
                        >
                            <CheckCircle size={16} /> Finalize
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

function SectionTitle({ text, theme }) {
    return (
        <h3 style={{
            fontSize: '0.85rem', fontWeight: 700, color: theme.textPrimary,
            marginBottom: '0.5rem', marginTop: '0.25rem',
            paddingBottom: '0.35rem',
            borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
        }}>
            {text}
        </h3>
    );
}
