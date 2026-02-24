import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { getVoiceScript } from '../config/voiceScripts';
import { Save, RefreshCw, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';

/**
 * Voice Script Editor
 * Allows developer admin to edit voice agent system instructions per location
 * Saves to Supabase voice_flow_configs table
 */
export default function VoiceScriptEditor() {
    const { theme } = useTheme();
    const { user, locations } = useAuth();

    const [selectedLocationId, setSelectedLocationId] = useState('');
    const [script, setScript] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState(null);
    const [saveStatus, setSaveStatus] = useState(null);

    // Set initial location when locations load
    useEffect(() => {
        if (locations.length > 0 && !selectedLocationId) {
            setSelectedLocationId(locations[0].id);
        }
    }, [locations]);

    // Load script when location changes
    useEffect(() => {
        if (selectedLocationId) {
            loadScript();
        }
    }, [selectedLocationId]);

    const getSelectedLocation = () => {
        return locations.find(l => l.id === selectedLocationId);
    };

    const loadScript = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('voice_flow_configs')
                .select('*')
                .eq('location_id', selectedLocationId)
                .single();

            if (data?.system_instruction) {
                setScript(data.system_instruction);
                if (data.updated_at) {
                    setLastSaved(new Date(data.updated_at));
                }
            } else {
                // Generate default from template
                const loc = getSelectedLocation();
                const defaultScript = getVoiceScript(
                    selectedLocationId,
                    user?.orgName || 'Dental Clinic',
                    loc?.name || ''
                );
                setScript(defaultScript.systemInstruction);
                setLastSaved(null);
            }
        } catch (error) {
            // If no config exists, generate default
            const loc = getSelectedLocation();
            const defaultScript = getVoiceScript(
                selectedLocationId,
                user?.orgName || 'Dental Clinic',
                loc?.name || ''
            );
            setScript(defaultScript.systemInstruction);
            setLastSaved(null);
        } finally {
            setLoading(false);
        }
    };

    const saveScript = async () => {
        setSaving(true);
        setSaveStatus(null);
        try {
            const loc = getSelectedLocation();
            const config = {
                location_id: selectedLocationId,
                org_id: user?.orgId || null,
                system_instruction: script,
                voice_name: 'Kore',
                model: 'gemini-2.5-flash-native-audio-preview-12-2025',
                supported_languages: ['en', 'hi', 'ta', 'te', 'ml', 'ur', 'kn', 'bn', 'mr', 'gu', 'pa'],
                updated_at: new Date().toISOString()
            };

            const { error } = await supabase
                .from('voice_flow_configs')
                .upsert(config, { onConflict: 'location_id' });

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
            const loc = getSelectedLocation();
            const defaultScript = getVoiceScript(
                selectedLocationId,
                user?.orgName || 'Dental Clinic',
                loc?.name || ''
            );
            setScript(defaultScript.systemInstruction);
        }
    };

    if (locations.length === 0) {
        return (
            <div className="text-center py-8" style={{ color: theme.textPrimaryMuted }}>
                No locations available. Register a clinic to manage voice scripts.
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Location Selector & Actions */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="flex items-center gap-2">
                    <FileText size={20} style={{ color: theme.textPrimaryMuted }} />
                    <select
                        value={selectedLocationId}
                        onChange={(e) => setSelectedLocationId(e.target.value)}
                        className="px-4 py-2 rounded-lg border font-medium"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'white',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.textPrimary
                        }}
                    >
                        {locations.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                                {loc.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={resetToDefault}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                            color: theme.textPrimary
                        }}
                    >
                        <RefreshCw size={18} />
                        Reset to Default
                    </button>

                    <button
                        onClick={saveScript}
                        disabled={saving || loading}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                        style={{
                            background: theme.accentPrimary,
                            color: 'white',
                            opacity: saving || loading ? 0.6 : 1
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
                    {loading ? (
                        <div className="text-center py-8" style={{ color: theme.textPrimaryMuted }}>
                            Loading script...
                        </div>
                    ) : (
                        <textarea
                            value={script}
                            onChange={(e) => setScript(e.target.value)}
                            rows={20}
                            className="w-full p-4 rounded-lg focus:outline-none focus:ring-2 font-mono text-sm"
                            style={{
                                background: theme.name === 'dark' ? 'rgba(0, 0, 0, 0.3)' : 'rgba(0, 0, 0, 0.02)',
                                border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                color: theme.textPrimary,
                                resize: 'vertical'
                            }}
                        />
                    )}
                </div>

                <div
                    className="p-4"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                        borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                    }}
                >
                    <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>
                        <strong>Character count:</strong> {script.length} characters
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
                            Kore
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span style={{ color: theme.textPrimaryMuted }}>Location:</span>
                        <span className="font-mono" style={{ color: theme.textPrimary }}>
                            {getSelectedLocation()?.name || 'None'}
                        </span>
                    </div>
                    <div className="flex justify-between">
                        <span style={{ color: theme.textPrimaryMuted }}>Languages:</span>
                        <span className="font-mono" style={{ color: theme.textPrimary }}>
                            11 (EN, HI, TA, TE, ML, UR, KN, BN, MR, GU, PA)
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
                    <li>- Start with language selection (11 Indian languages supported)</li>
                    <li>- Keep the greeting professional and friendly</li>
                    <li>- DO NOT include appointment scheduling language</li>
                    <li>- Focus on data collection: name, phone, email, insurance, reason for visit</li>
                    <li>- Always verify spelling for names and email addresses</li>
                    <li>- End with a clear expectation (clinic will call back within 24 hours)</li>
                </ul>
            </div>
        </div>
    );
}
