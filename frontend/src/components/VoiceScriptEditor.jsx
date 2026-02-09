import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { Save, RefreshCw, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import { VOICE_SCRIPTS } from '../config/voiceScripts';

/**
 * Voice Script Editor
 * Allows developer admin to edit voice agent system instructions
 * Saves to Supabase voice_flow_configs table
 */
export default function VoiceScriptEditor() {
    const { theme } = useTheme();
    const { user } = useAuth();

    const [selectedClinic, setSelectedClinic] = useState('reddington');
    const [scripts, setScripts] = useState({
        reddington: '',
        belle_mead: ''
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState(null);
    const [saveStatus, setSaveStatus] = useState(null); // 'success', 'error', null

    useEffect(() => {
        loadScripts();
    }, []);

    const loadScripts = async () => {
        setLoading(true);
        try {
            // Load scripts for both clinics from Supabase
            const { data: reddingtonData, error: reddingtonError } = await supabase
                .from('voice_flow_configs')
                .select('*')
                .eq('clinic_id', 'reddington')
                .single();

            const { data: belleMeadData, error: belleMeadError } = await supabase
                .from('voice_flow_configs')
                .select('*')
                .eq('clinic_id', 'belle_mead')
                .single();

            setScripts({
                reddington: reddingtonData?.system_instruction || VOICE_SCRIPTS.reddington.systemInstruction,
                belle_mead: belleMeadData?.system_instruction || VOICE_SCRIPTS.belle_mead.systemInstruction
            });

            if (reddingtonData?.updated_at) {
                setLastSaved(new Date(reddingtonData.updated_at));
            }
        } catch (error) {
            console.error('Error loading scripts:', error);
            // Fallback to default scripts
            setScripts({
                reddington: VOICE_SCRIPTS.reddington.systemInstruction,
                belle_mead: VOICE_SCRIPTS.belle_mead.systemInstruction
            });
        } finally {
            setLoading(false);
        }
    };

    const saveScript = async () => {
        setSaving(true);
        setSaveStatus(null);
        try {
            const config = {
                clinic_id: selectedClinic,
                system_instruction: scripts[selectedClinic],
                voice_name: VOICE_SCRIPTS[selectedClinic].voiceName,
                model: 'gemini-2.5-flash-native-audio-preview',
                updated_at: new Date().toISOString()
            };

            // Upsert to Supabase
            const { error } = await supabase
                .from('voice_flow_configs')
                .upsert(config, { onConflict: 'clinic_id' });

            if (error) throw error;

            setLastSaved(new Date());
            setSaveStatus('success');
            setTimeout(() => setSaveStatus(null), 3000);
        } catch (error) {
            console.error('Error saving script:', error);
            setSaveStatus('error');
        } finally {
            setSaving(false);
        }
    };

    const resetToDefault = () => {
        if (window.confirm('Reset to default script? This will discard your changes.')) {
            setScripts({
                ...scripts,
                [selectedClinic]: VOICE_SCRIPTS[selectedClinic].systemInstruction
            });
        }
    };

    const handleScriptChange = (value) => {
        setScripts({
            ...scripts,
            [selectedClinic]: value
        });
    };

    if (loading) {
        return (
            <div className="text-center py-8" style={{ color: theme.textPrimaryMuted }}>
                Loading voice scripts...
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Clinic Selector & Actions */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center gap-2">
                    <FileText size={20} style={{ color: theme.textPrimaryMuted }} />
                    <select
                        value={selectedClinic}
                        onChange={(e) => setSelectedClinic(e.target.value)}
                        className="px-4 py-2 rounded-lg border font-medium"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'white',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.text
                        }}
                    >
                        <option value="reddington">Reddington Dental</option>
                        <option value="belle_mead">Belle Mead Dental</option>
                    </select>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={resetToDefault}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                            color: theme.text
                        }}
                    >
                        <RefreshCw size={18} />
                        Reset to Default
                    </button>

                    <button
                        onClick={saveScript}
                        disabled={saving}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                        style={{
                            background: theme.accentPrimary,
                            color: 'white',
                            opacity: saving ? 0.6 : 1
                        }}
                    >
                        <Save size={18} />
                        {saving ? 'Saving...' : 'Save Script'}
                    </button>
                </div>
            </div>

            {/* Save Status */}
            {saveStatus && (
                <div
                    className="p-3 rounded-lg flex items-center gap-2"
                    style={{
                        background: saveStatus === 'success' ? '#dcfce7' : '#fef2f2',
                        border: `1px solid ${saveStatus === 'success' ? '#16a34a40' : '#dc262640'}`
                    }}
                >
                    {saveStatus === 'success' ? (
                        <>
                            <CheckCircle2 size={20} style={{ color: '#16a34a' }} />
                            <span style={{ color: '#16a34a' }}>Script saved successfully!</span>
                        </>
                    ) : (
                        <>
                            <AlertCircle size={20} style={{ color: '#dc2626' }} />
                            <span style={{ color: '#dc2626' }}>Error saving script. Please try again.</span>
                        </>
                    )}
                </div>
            )}

            {/* Last Saved Info */}
            {lastSaved && (
                <div
                    className="p-3 rounded-lg"
                    style={{
                        background: `${theme.accentPrimary}10`,
                        border: `1px solid ${theme.accentPrimary}40`
                    }}
                >
                    <p className="text-sm" style={{ color: theme.textPrimaryMuted }}>
                        <strong>Last saved:</strong> {lastSaved.toLocaleString()}
                    </p>
                </div>
            )}

            {/* Editor */}
            <div
                className="rounded-2xl overflow-hidden"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                <div
                    className="p-4"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                        borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <h3 className="font-semibold" style={{ color: theme.textPrimary }}>
                        System Instruction
                    </h3>
                    <p className="text-sm mt-1" style={{ color: theme.textPrimaryMuted }}>
                        This prompt controls how the voice agent interacts with patients.
                    </p>
                </div>

                <div className="p-4">
                    <textarea
                        value={scripts[selectedClinic]}
                        onChange={(e) => handleScriptChange(e.target.value)}
                        rows={20}
                        className="w-full p-4 rounded-lg focus:outline-none focus:ring-2 font-mono text-sm"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.02)',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.textPrimary,
                            resize: 'vertical'
                        }}
                    />
                </div>

                <div
                    className="p-4"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                        borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>
                        <strong>Character count:</strong> {scripts[selectedClinic].length} characters
                    </p>
                </div>
            </div>

            {/* Configuration Info */}
            <div
                className="p-4 rounded-2xl"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                    Current Configuration
                </h3>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span style={{ color: theme.textPrimaryMuted }}>Model:</span>
                        <span className="font-mono" style={{ color: theme.textPrimary }}>
                            gemini-2.5-flash-native-audio-preview
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span style={{ color: theme.textPrimaryMuted }}>Voice:</span>
                        <span className="font-mono" style={{ color: theme.textPrimary }}>
                            {VOICE_SCRIPTS[selectedClinic].voiceName}
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span style={{ color: theme.textPrimaryMuted }}>Clinic Name:</span>
                        <span className="font-mono" style={{ color: theme.textPrimary }}>
                            {VOICE_SCRIPTS[selectedClinic].clinicName}
                        </span>
                    </div>
                </div>
            </div>

            {/* Guidelines */}
            <div
                className="p-4 rounded-2xl"
                style={{
                    background: `${theme.accentPrimary}10`,
                    border: `1px solid ${theme.accentPrimary}40`
                }}
            >
                <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                    Script Guidelines
                </h3>
                <ul className="space-y-2 text-sm" style={{ color: theme.textPrimaryMuted }}>
                    <li>• Keep the greeting professional and friendly</li>
                    <li>• DO NOT include appointment scheduling language</li>
                    <li>• Focus on data collection: name, phone, email, insurance, reason for visit</li>
                    <li>• Always verify spelling for names and email addresses</li>
                    <li>• End with a clear expectation (clinic will call back within 24 hours)</li>
                    <li>• Use the savePatientInquiry tool to save collected data</li>
                </ul>
            </div>
        </div>
    );
}
