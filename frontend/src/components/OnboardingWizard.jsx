import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabaseClient';
import {
    Sparkles,
    Mic,
    CheckCircle,
    ArrowRight,
    ArrowLeft,
    RotateCcw,
    Loader2,
    AlertCircle,
    Stethoscope,
} from 'lucide-react';

const VOICE_OPTIONS = [
    { value: 'Kore', label: 'Kore', description: 'Calm and professional' },
    { value: 'Aoede', label: 'Aoede', description: 'Warm and melodic' },
    { value: 'Charon', label: 'Charon', description: 'Deep and authoritative' },
    { value: 'Fenrir', label: 'Fenrir', description: 'Clear and energetic' },
    { value: 'Puck', label: 'Puck', description: 'Friendly and approachable' },
];

const MIN_INSTRUCTION_LENGTH = 100;

const LANGUAGE_OPTIONS = [
    { code: 'en', label: 'English', locked: true },
    { code: 'hi', label: 'Hindi' },
    { code: 'te', label: 'Telugu' },
    { code: 'ta', label: 'Tamil' },
    { code: 'mr', label: 'Marathi' },
    { code: 'kn', label: 'Kannada' },
];

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function OnboardingWizard({ orgId, locationId, clinicName, onComplete }) {
    const { user } = useAuth();
    const { theme } = useTheme();

    const [step, setStep] = useState(1);
    const [specialtyData, setSpecialtyData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activating, setActivating] = useState(false);
    const [error, setError] = useState(null);
    const [showFullPrompt, setShowFullPrompt] = useState(false);

    // Voice config state
    const [systemInstruction, setSystemInstruction] = useState('');
    const [defaultInstruction, setDefaultInstruction] = useState('');
    const [voiceName, setVoiceName] = useState('Kore');
    const [supportedLanguages, setSupportedLanguages] = useState(['en']);

    useEffect(() => {
        loadSpecialtyData();
    }, [orgId]);

    const loadSpecialtyData = async () => {
        setLoading(true);
        try {
            // Get org's specialty_key
            const { data: orgData, error: orgErr } = await supabase
                .from('organizations')
                .select('specialty_key, specialty_display_name, name')
                .eq('id', orgId)
                .single();

            if (orgErr) throw orgErr;

            const specialtyKey = orgData?.specialty_key || 'general_practice';

            // Get specialty config
            const { data: specData, error: specErr } = await supabase
                .from('specialty_configs')
                .select('display_name, description, chief_complaints, sample_reasons, voice_prompt_template')
                .eq('specialty_key', specialtyKey)
                .single();

            if (specErr) throw specErr;

            setSpecialtyData({
                ...specData,
                specialtyKey,
                orgName: orgData?.name || clinicName,
            });

            // Pre-fill voice prompt with clinic name substituted
            const template = specData?.voice_prompt_template || '';
            const filled = template
                .replace(/\{clinic_name\}/g, orgData?.name || clinicName || 'our clinic')
                .replace(/\{location_suffix\}/g, '');
            setSystemInstruction(filled);
            setDefaultInstruction(filled);
        } catch (err) {
            console.error('Error loading specialty data:', err);
            setError('Failed to load clinic configuration. Please refresh the page.');
        } finally {
            setLoading(false);
        }
    };

    const handleResetToDefault = () => {
        setSystemInstruction(defaultInstruction);
    };

    const toggleLanguage = (code) => {
        if (code === 'en') return; // English cannot be unchecked
        setSupportedLanguages(prev =>
            prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
        );
    };

    const handleActivate = async () => {
        setActivating(true);
        setError(null);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const res = await fetch(`${API_BASE}/api/onboarding/complete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': session?.access_token ? `Bearer ${session.access_token}` : '',
                },
                body: JSON.stringify({
                    voiceConfig: {
                        systemInstruction,
                        voiceName,
                        supportedLanguages,
                    },
                    orgId,
                    locationId,
                }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.detail || `Activation failed (${res.status})`);
            }

            onComplete();
        } catch (err) {
            console.error('Activation error:', err);
            setError(err.message || 'Failed to activate clinic. Please try again.');
        } finally {
            setActivating(false);
        }
    };

    const isInstructionValid = systemInstruction.trim().length >= MIN_INSTRUCTION_LENGTH;

    const canProceed = () => {
        if (step === 2) return isInstructionValid;
        return true;
    };

    if (loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center">
                <div className="text-center">
                    <Loader2 size={32} className="animate-spin mx-auto mb-3" style={{ color: theme.accentPrimary }} />
                    <p style={{ color: theme.textMuted }}>Preparing your clinic setup...</p>
                </div>
            </div>
        );
    }

    const cardStyle = {
        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
    };

    const chiefComplaints = Array.isArray(specialtyData?.chief_complaints)
        ? specialtyData.chief_complaints
        : [];
    const sampleReasons = Array.isArray(specialtyData?.sample_reasons)
        ? specialtyData.sample_reasons
        : [];

    return (
        <div className="max-w-2xl mx-auto px-4 py-6 md:py-10">
            {/* Progress Indicator */}
            <div className="flex items-center justify-center gap-2 mb-8">
                {[1, 2, 3].map(s => (
                    <div key={s} className="flex items-center gap-2">
                        <div
                            className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300"
                            style={{
                                background: s <= step ? theme.accentPrimary : theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                color: s <= step ? 'white' : theme.textMuted,
                            }}
                        >
                            {s < step ? <CheckCircle size={16} /> : s}
                        </div>
                        {s < 3 && (
                            <div
                                className="w-12 md:w-20 h-0.5 rounded"
                                style={{
                                    background: s < step ? theme.accentPrimary : theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                                }}
                            />
                        )}
                    </div>
                ))}
            </div>
            <p className="text-center text-sm mb-6" style={{ color: theme.textMuted }}>
                Step {step} of 3
            </p>

            {/* ---- STEP 1: Welcome ---- */}
            {step === 1 && (
                <div className="space-y-6">
                    <div className="text-center">
                        <div
                            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                            style={{ background: `${theme.accentPrimary}20` }}
                        >
                            <Sparkles size={28} style={{ color: theme.accentPrimary }} />
                        </div>
                        <h1 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                            Welcome to Healix!
                        </h1>
                        <p className="text-lg" style={{ color: theme.textMuted }}>
                            Let&apos;s set up <strong style={{ color: theme.textPrimary }}>{specialtyData?.orgName || clinicName}</strong> in just a few steps.
                        </p>
                    </div>

                    {/* Specialty Card */}
                    <div className="p-5 rounded-2xl" style={cardStyle}>
                        <div className="flex items-center gap-3 mb-3">
                            <div
                                className="w-10 h-10 rounded-lg flex items-center justify-center"
                                style={{ background: `${theme.accentPrimary}15` }}
                            >
                                <Stethoscope size={20} style={{ color: theme.accentPrimary }} />
                            </div>
                            <div>
                                <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                                    {specialtyData?.display_name || 'General Practice'}
                                </h3>
                                <p className="text-sm" style={{ color: theme.textMuted }}>
                                    {specialtyData?.description || 'Medical practice'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Chief Complaints Preview */}
                    {chiefComplaints.length > 0 && (
                        <div className="p-5 rounded-2xl" style={cardStyle}>
                            <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                                Common Patient Concerns
                            </h3>
                            <p className="text-sm mb-3" style={{ color: theme.textMuted }}>
                                Maya will be trained to handle these types of inquiries:
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {chiefComplaints.slice(0, 6).map((complaint, i) => (
                                    <span
                                        key={i}
                                        className="text-sm px-3 py-1.5 rounded-full"
                                        style={{
                                            background: theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                            color: theme.textPrimary,
                                        }}
                                    >
                                        {typeof complaint === 'string' ? complaint : complaint}
                                    </span>
                                ))}
                                {chiefComplaints.length > 6 && (
                                    <span className="text-sm px-3 py-1.5" style={{ color: theme.textMuted }}>
                                        +{chiefComplaints.length - 6} more
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Sample Reasons */}
                    {sampleReasons.length > 0 && (
                        <div className="p-5 rounded-2xl" style={cardStyle}>
                            <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                                Sample Visit Reasons
                            </h3>
                            <div className="flex flex-wrap gap-2">
                                {sampleReasons.map((reason, i) => (
                                    <span
                                        key={i}
                                        className="text-sm px-3 py-1.5 rounded-lg font-medium"
                                        style={{
                                            background: `${theme.accentPrimary}12`,
                                            color: theme.accentPrimary,
                                        }}
                                    >
                                        {reason}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Next Button */}
                    <button
                        onClick={() => setStep(2)}
                        className="w-full py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-90"
                        style={{ background: theme.accentPrimary, color: 'white' }}
                    >
                        Configure Voice Agent
                        <ArrowRight size={18} />
                    </button>
                </div>
            )}

            {/* ---- STEP 2: Voice Setup ---- */}
            {step === 2 && (
                <div className="space-y-6">
                    <div className="text-center">
                        <div
                            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                            style={{ background: `${theme.accentPrimary}20` }}
                        >
                            <Mic size={28} style={{ color: theme.accentPrimary }} />
                        </div>
                        <h1 className="text-2xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                            Voice Agent Setup
                        </h1>
                        <p style={{ color: theme.textMuted }}>
                            Customize how Maya speaks with your patients.
                        </p>
                    </div>

                    {/* Voice Name */}
                    <div className="p-5 rounded-2xl" style={cardStyle}>
                        <label className="font-semibold block mb-3" style={{ color: theme.textPrimary }}>
                            Voice
                        </label>
                        <div className="space-y-2">
                            {VOICE_OPTIONS.map(v => (
                                <label
                                    key={v.value}
                                    className="flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all duration-200"
                                    style={{
                                        background: voiceName === v.value
                                            ? `${theme.accentPrimary}12`
                                            : 'transparent',
                                        border: `1.5px solid ${voiceName === v.value ? theme.accentPrimary : 'transparent'}`,
                                    }}
                                >
                                    <input
                                        type="radio"
                                        name="voiceName"
                                        value={v.value}
                                        checked={voiceName === v.value}
                                        onChange={() => setVoiceName(v.value)}
                                        className="sr-only"
                                    />
                                    <div
                                        className="w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0"
                                        style={{
                                            borderColor: voiceName === v.value ? theme.accentPrimary : theme.textMuted,
                                        }}
                                    >
                                        {voiceName === v.value && (
                                            <div
                                                className="w-2 h-2 rounded-full"
                                                style={{ background: theme.accentPrimary }}
                                            />
                                        )}
                                    </div>
                                    <div>
                                        <span className="font-medium" style={{ color: theme.textPrimary }}>
                                            {v.label}
                                        </span>
                                        <span className="text-sm ml-2" style={{ color: theme.textMuted }}>
                                            — {v.description}
                                        </span>
                                    </div>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* Language Selection */}
                    <div className="p-5 rounded-2xl" style={cardStyle}>
                        <label className="font-semibold block mb-3" style={{ color: theme.textPrimary }}>
                            Languages your patients speak
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {LANGUAGE_OPTIONS.map(lang => {
                                const checked = supportedLanguages.includes(lang.code);
                                return (
                                    <label
                                        key={lang.code}
                                        className="flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-all duration-200"
                                        style={{
                                            background: checked ? `${theme.accentPrimary}10` : 'transparent',
                                            opacity: lang.locked ? 0.7 : 1,
                                            cursor: lang.locked ? 'default' : 'pointer',
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={lang.locked}
                                            onChange={() => toggleLanguage(lang.code)}
                                            className="w-4 h-4 rounded accent-current"
                                            style={{ accentColor: theme.accentPrimary }}
                                        />
                                        <span className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                            {lang.label}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    {/* System Instruction */}
                    <div className="p-5 rounded-2xl" style={cardStyle}>
                        <div className="flex items-center justify-between mb-3">
                            <label className="font-semibold" style={{ color: theme.textPrimary }}>
                                Voice Prompt
                            </label>
                            <button
                                onClick={handleResetToDefault}
                                className="flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-all duration-200 hover:opacity-80"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                    color: theme.textMuted,
                                }}
                            >
                                <RotateCcw size={13} />
                                Reset to Default
                            </button>
                        </div>
                        <p className="text-sm mb-3" style={{ color: theme.textMuted }}>
                            This is the instruction Maya follows when answering calls. You can customize it for your clinic.
                        </p>
                        <textarea
                            value={systemInstruction}
                            onChange={e => setSystemInstruction(e.target.value)}
                            rows={10}
                            className="w-full rounded-xl p-4 text-sm font-mono resize-y focus:outline-none focus:ring-2 transition-all"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.03)',
                                color: theme.textPrimary,
                                border: `1px solid ${!isInstructionValid && systemInstruction.length > 0 ? '#dc2626' : theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                                focusRingColor: theme.accentPrimary,
                            }}
                        />
                        <div className="flex items-center justify-between mt-2">
                            <div>
                                {!isInstructionValid && systemInstruction.length > 0 && (
                                    <div className="flex items-center gap-1.5 text-sm" style={{ color: '#dc2626' }}>
                                        <AlertCircle size={14} />
                                        <span>Minimum {MIN_INSTRUCTION_LENGTH} characters required</span>
                                    </div>
                                )}
                            </div>
                            <span
                                className="text-sm"
                                style={{
                                    color: isInstructionValid ? theme.textMuted : systemInstruction.length > 0 ? '#dc2626' : theme.textMuted,
                                }}
                            >
                                {systemInstruction.trim().length} / {MIN_INSTRUCTION_LENGTH} min
                            </span>
                        </div>
                    </div>

                    {/* Navigation */}
                    <div className="flex gap-3">
                        <button
                            onClick={() => setStep(1)}
                            className="flex-1 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-80"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                                color: theme.textPrimary,
                            }}
                        >
                            <ArrowLeft size={18} />
                            Back
                        </button>
                        <button
                            onClick={() => setStep(3)}
                            disabled={!canProceed()}
                            className="flex-[2] py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-90"
                            style={{
                                background: canProceed() ? theme.accentPrimary : theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)',
                                color: canProceed() ? 'white' : theme.textMuted,
                                cursor: canProceed() ? 'pointer' : 'not-allowed',
                            }}
                        >
                            Review & Activate
                            <ArrowRight size={18} />
                        </button>
                    </div>
                </div>
            )}

            {/* ---- STEP 3: Review & Activate ---- */}
            {step === 3 && (
                <div className="space-y-6">
                    <div className="text-center">
                        <div
                            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                            style={{ background: '#dcfce7' }}
                        >
                            <CheckCircle size={28} style={{ color: '#16a34a' }} />
                        </div>
                        <h1 className="text-2xl font-bold mb-2" style={{ color: theme.textPrimary }}>
                            Ready to Activate
                        </h1>
                        <p style={{ color: theme.textMuted }}>
                            Review your settings and activate your clinic.
                        </p>
                    </div>

                    {/* Summary Card */}
                    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                        <div className="flex justify-between items-start">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>Clinic</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {specialtyData?.orgName || clinicName}
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div className="flex justify-between items-start">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>Specialty</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {specialtyData?.display_name}
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div className="flex justify-between items-start">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>Voice</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {VOICE_OPTIONS.find(v => v.value === voiceName)?.label} — {VOICE_OPTIONS.find(v => v.value === voiceName)?.description}
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div>
                            <span className="text-sm font-medium block mb-2" style={{ color: theme.textMuted }}>
                                Voice Prompt Preview
                            </span>
                            <p
                                className="text-sm rounded-lg p-3 font-mono whitespace-pre-wrap"
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.03)',
                                    color: theme.textPrimary,
                                    maxHeight: showFullPrompt ? 'none' : '6rem',
                                    overflow: 'hidden',
                                }}
                            >
                                {showFullPrompt
                                    ? systemInstruction.trim()
                                    : systemInstruction.trim().slice(0, 200)}
                                {!showFullPrompt && systemInstruction.trim().length > 200 && '...'}
                            </p>
                            {systemInstruction.trim().length > 200 && (
                                <button
                                    type="button"
                                    onClick={() => setShowFullPrompt(prev => !prev)}
                                    className="text-sm font-medium mt-1.5"
                                    style={{ color: theme.accentPrimary }}
                                >
                                    {showFullPrompt ? 'Show less' : 'Show full prompt'}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Error message */}
                    {error && (
                        <div
                            className="p-4 rounded-xl flex items-start gap-3"
                            style={{ background: '#fee2e2', border: '1px solid #fecaca' }}
                        >
                            <AlertCircle size={18} className="flex-shrink-0 mt-0.5" style={{ color: '#dc2626' }} />
                            <p className="text-sm" style={{ color: '#991b1b' }}>{error}</p>
                        </div>
                    )}

                    {/* Navigation */}
                    <div className="flex gap-3">
                        <button
                            onClick={() => setStep(2)}
                            disabled={activating}
                            className="flex-1 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-80"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                                color: theme.textPrimary,
                                opacity: activating ? 0.5 : 1,
                            }}
                        >
                            <ArrowLeft size={18} />
                            Back
                        </button>
                        <button
                            onClick={handleActivate}
                            disabled={activating}
                            className="flex-[2] py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-90"
                            style={{
                                background: '#16a34a',
                                color: 'white',
                                opacity: activating ? 0.7 : 1,
                            }}
                        >
                            {activating ? (
                                <>
                                    <Loader2 size={18} className="animate-spin" />
                                    Activating...
                                </>
                            ) : (
                                <>
                                    <CheckCircle size={18} />
                                    Activate My Clinic
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
