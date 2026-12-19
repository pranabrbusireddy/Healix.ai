import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../services/supabaseClient';
import { LANGUAGES, applyLanguages, languageNames } from '../config/languages';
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

const PHONE_LINES = [
    { value: 'jio', label: 'Jio mobile' },
    { value: 'airtel', label: 'Airtel mobile' },
    { value: 'other_mobile', label: 'Other mobile (Vi, BSNL…)' },
    { value: 'landline', label: 'Landline or office phone system' },
];

// Same rule as normalize_indian_phone in backend/routes/onboarding_routes.py
const isIndianPhone = (value) => {
    const digits = value.replace(/\D/g, '').replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/, '');
    return /^[2-9]\d{9}$/.test(digits);
};

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function OnboardingWizard({ orgId, locationId, clinicName, onComplete }) {
    const { authenticatedFetch } = useAuth();
    const { theme } = useTheme();

    const [step, setStep] = useState(1);
    const [specialtyData, setSpecialtyData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activating, setActivating] = useState(false);
    const [error, setError] = useState(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [showFullPrompt, setShowFullPrompt] = useState(false);

    // Voice config state
    const [systemInstruction, setSystemInstruction] = useState('');
    const [defaultInstruction, setDefaultInstruction] = useState('');
    const [voiceName, setVoiceName] = useState('Kore');
    const [supportedLanguages, setSupportedLanguages] = useState(['en', 'hi']);

    const [details, setDetails] = useState({ phone: '', phoneLine: '', city: '', state: '', numLocations: 1 });
    const setDetail = (name, value) => setDetails(prev => ({ ...prev, [name]: value }));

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
                .select('display_name, description, voice_prompt_template')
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
            setSystemInstruction(applyLanguages(filled, supportedLanguages));
            setDefaultInstruction(filled);
        } catch (err) {
            console.error('Error loading specialty data:', err);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    };

    const handleResetToDefault = () => {
        setSystemInstruction(applyLanguages(defaultInstruction, supportedLanguages));
    };

    const toggleLanguage = (code) => {
        if (code === 'en') return; // English cannot be unchecked
        const next = supportedLanguages.includes(code)
            ? supportedLanguages.filter(c => c !== code)
            : [...supportedLanguages, code];
        setSupportedLanguages(next);
        setSystemInstruction(applyLanguages(systemInstruction, next));
    };

    const handleActivate = async () => {
        setActivating(true);
        setError(null);
        try {
            const res = await authenticatedFetch(`${API_BASE}/api/onboarding/complete`, {
                method: 'POST',
                body: JSON.stringify({
                    voiceConfig: {
                        systemInstruction,
                        voiceName,
                        supportedLanguages,
                    },
                    clinicDetails: details,
                    orgId,
                    locationId,
                }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                // FastAPI sends a list when a field is invalid, and a string otherwise
                throw new Error(typeof errData.detail === 'string'
                    ? errData.detail
                    : 'Please check your clinic details and try again.');
            }

            onComplete();
        } catch (err) {
            console.error('Activation error:', err);
            setError(err.message || 'Could not save your setup. Please try again.');
        } finally {
            setActivating(false);
        }
    };

    const isInstructionValid = systemInstruction.trim().length >= MIN_INSTRUCTION_LENGTH;

    const detailsValid = isIndianPhone(details.phone) && details.phoneLine && details.city.trim() && details.state.trim();

    const canProceed = () => {
        if (step === 1) return detailsValid;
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

    if (loadFailed) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center text-center px-4">
                <div>
                    <p className="mb-4" style={{ color: theme.textPrimary }}>We couldn&apos;t load your clinic setup.</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-5 py-3 rounded-xl font-semibold"
                        style={{ background: theme.accentPrimary, color: 'white' }}
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    const fieldStyle = {
        background: theme.bgPrimary,
        color: theme.textPrimary,
        border: `1px solid ${theme.border}`,
    };

    const cardStyle = {
        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
    };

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

                    {/* Clinic details */}
                    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                        <div>
                            <label htmlFor="clinic-phone" className="font-semibold block mb-1" style={{ color: theme.textPrimary }}>
                                Clinic phone number
                            </label>
                            <p className="text-sm mb-2" style={{ color: theme.textMuted }}>
                                The number your patients already call. You keep it.
                            </p>
                            <input
                                id="clinic-phone"
                                type="tel"
                                autoComplete="tel"
                                value={details.phone}
                                onChange={e => setDetail('phone', e.target.value)}
                                placeholder="98765 43210"
                                className="w-full px-4 py-3 rounded-lg focus:outline-none focus:ring-2"
                                style={fieldStyle}
                            />
                            {details.phone.length > 0 && !isIndianPhone(details.phone) && (
                                <p className="text-sm mt-1.5" style={{ color: theme.textMuted }}>
                                    Enter 10 digits. For a landline, include the STD code.
                                </p>
                            )}
                        </div>
                        <div>
                            <label htmlFor="phone-line" className="font-semibold block mb-2" style={{ color: theme.textPrimary }}>
                                What kind of line is it?
                            </label>
                            <select
                                id="phone-line"
                                value={details.phoneLine}
                                onChange={e => setDetail('phoneLine', e.target.value)}
                                className="w-full px-4 py-3 rounded-lg focus:outline-none focus:ring-2"
                                style={fieldStyle}
                            >
                                <option value="">Choose one</option>
                                {PHONE_LINES.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                            </select>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="clinic-city" className="font-semibold block mb-2" style={{ color: theme.textPrimary }}>City</label>
                                <input
                                    id="clinic-city"
                                    value={details.city}
                                    maxLength={100}
                                    onChange={e => setDetail('city', e.target.value)}
                                    placeholder="Hyderabad"
                                    className="w-full px-4 py-3 rounded-lg focus:outline-none focus:ring-2"
                                    style={fieldStyle}
                                />
                            </div>
                            <div>
                                <label htmlFor="clinic-state" className="font-semibold block mb-2" style={{ color: theme.textPrimary }}>State</label>
                                <input
                                    id="clinic-state"
                                    value={details.state}
                                    maxLength={100}
                                    onChange={e => setDetail('state', e.target.value)}
                                    placeholder="Telangana"
                                    className="w-full px-4 py-3 rounded-lg focus:outline-none focus:ring-2"
                                    style={fieldStyle}
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="clinic-locations" className="font-semibold block mb-2" style={{ color: theme.textPrimary }}>
                                How many locations do you have?
                            </label>
                            <select
                                id="clinic-locations"
                                value={details.numLocations}
                                onChange={e => setDetail('numLocations', Number(e.target.value))}
                                className="w-full px-4 py-3 rounded-lg focus:outline-none focus:ring-2"
                                style={fieldStyle}
                            >
                                {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}
                                <option value={5}>5 or more</option>
                            </select>
                            {details.numLocations > 1 && (
                                <p className="text-sm mt-1.5" style={{ color: theme.textMuted }}>
                                    You&apos;re setting up the first one now. The Healix team will help you add the others.
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Next Button */}
                    <button
                        onClick={() => setStep(2)}
                        disabled={!canProceed()}
                        className="w-full py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ background: theme.accentPrimary, color: 'white' }}
                    >
                        Next: choose Maya&apos;s voice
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
                            How Maya sounds
                        </h1>
                        <p style={{ color: theme.textMuted }}>
                            Choose a voice and the languages your patients speak.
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
                            {LANGUAGES.map(lang => {
                                const checked = supportedLanguages.includes(lang.code);
                                const locked = lang.code === 'en';
                                return (
                                    <label
                                        key={lang.code}
                                        className="flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-all duration-200"
                                        style={{
                                            background: checked ? `${theme.accentPrimary}10` : 'transparent',
                                            opacity: locked ? 0.7 : 1,
                                            cursor: locked ? 'default' : 'pointer',
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            disabled={locked}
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
                    <details className="p-5 rounded-2xl" style={cardStyle}>
                        <summary className="font-semibold cursor-pointer" style={{ color: theme.textPrimary }}>
                            Advanced: edit Maya&apos;s script
                        </summary>
                        <div className="flex items-center justify-between mt-4 mb-3">
                            <label htmlFor="voice-script" className="font-semibold" style={{ color: theme.textPrimary }}>
                                Maya&apos;s script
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
                            id="voice-script"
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
                    </details>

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
                            Review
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
                            Check your setup
                        </h1>
                        <p style={{ color: theme.textMuted }}>
                            You can finish now. Maya starts answering once we connect your phone line.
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

                        <div className="flex justify-between items-start gap-4">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>Languages</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {languageNames(supportedLanguages).join(', ')}
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div className="flex justify-between items-start gap-4">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>Phone</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {details.phone} ({PHONE_LINES.find(l => l.value === details.phoneLine)?.label})
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div className="flex justify-between items-start gap-4">
                            <span className="text-sm font-medium" style={{ color: theme.textMuted }}>City</span>
                            <span className="font-semibold text-right" style={{ color: theme.textPrimary }}>
                                {details.city}, {details.state}
                            </span>
                        </div>
                        <div style={{ borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}` }} />

                        <div>
                            <span className="text-sm font-medium block mb-2" style={{ color: theme.textMuted }}>
                                Maya&apos;s script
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
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <CheckCircle size={18} />
                                    Finish setup
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
