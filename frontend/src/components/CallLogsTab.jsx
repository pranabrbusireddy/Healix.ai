import { useState, useEffect, Fragment } from 'react';
import { useTheme } from '../context/ThemeContext';
import { getCallLogsByLocation } from '../services/inquiryService';
import { Phone, Clock, ChevronDown, ChevronUp, Mic, MessageSquare, Download, CheckCircle, XCircle, Star } from 'lucide-react';
import { arrayToCSV, downloadCSV } from '../utils/csvExport';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * CallLogsTab Component
 * Displays call logs with inline transcript expansion and audio playback
 */
export default function CallLogsTab({ locationId }) {
    const { theme } = useTheme();

    const [callLogs, setCallLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedRow, setExpandedRow] = useState(null);

    useEffect(() => {
        if (locationId) loadCallLogs();
    }, [locationId]);

    const loadCallLogs = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getCallLogsByLocation(locationId);
            setCallLogs(data);
        } catch (error) {
            console.error('Error loading call logs:', error);
            setError(error.message || 'Failed to load call logs');
        } finally {
            setLoading(false);
        }
    };

    // Stats
    const totalCalls = callLogs.length;
    const avgDuration = totalCalls > 0 ? Math.round(callLogs.reduce((sum, c) => sum + (c.duration || 0), 0) / totalCalls) : 0;
    const dataCollectedPct = totalCalls > 0 ? Math.round((callLogs.filter(c => c.patientDataCollected).length / totalCalls) * 100) : 0;
    const scoredCalls = callLogs.filter(c => c.qualityScore);
    const avgQuality = scoredCalls.length > 0
        ? Math.round(scoredCalls.reduce((sum, c) => sum + ((c.qualityScore.data_completeness + c.qualityScore.professionalism) / 2), 0) / scoredCalls.length)
        : null;

    const QualityBadge = ({ score }) => {
        if (!score) return <span style={{ color: theme.textMuted }}>--</span>;
        const avg = Math.round((score.data_completeness + score.professionalism) / 2);
        const color = avg >= 70 ? '#16a34a' : avg >= 40 ? '#ca8a04' : '#dc2626';
        const bg = avg >= 70 ? '#dcfce7' : avg >= 40 ? '#fef9c3' : '#fef2f2';
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium"
                  style={{ background: bg, color }}>
                <Star size={10} />
                {avg}%
            </span>
        );
    };

    const formatDuration = (seconds) => {
        if (!seconds) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const formatDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        try {
            const date = new Date(timestamp);
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch {
            return 'N/A';
        }
    };

    const formatTime = (ts) => {
        if (!ts) return '';
        try {
            return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        } catch {
            return '';
        }
    };

    const handleExportCSV = () => {
        const columns = [
            { key: 'createdAt', label: 'Date/Time' },
            { key: 'fromNumber', label: 'From Number' },
            { key: 'toNumber', label: 'To Number' },
            { key: 'duration', label: 'Duration (s)' },
            { key: 'status', label: 'Status' },
            { key: 'patientDataCollected', label: 'Data Collected' },
            { key: 'preferredLanguage', label: 'Language' },
        ];
        const csv = arrayToCSV(callLogs, columns);
        const date = new Date().toISOString().slice(0, 10);
        downloadCSV(csv, `call_logs_${date}.csv`);
    };

    const cardStyle = {
        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
    };

    return (
        <div className="space-y-4">
            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl" style={cardStyle}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textMuted }}>Total Calls</p>
                    <p className="text-2xl font-bold" style={{ color: theme.textPrimary }}>{totalCalls}</p>
                </div>
                <div className="p-4 rounded-xl" style={cardStyle}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textMuted }}>Avg Duration</p>
                    <p className="text-2xl font-bold" style={{ color: theme.textPrimary }}>{formatDuration(avgDuration)}</p>
                </div>
                <div className="p-4 rounded-xl" style={cardStyle}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textMuted }}>Data Collected</p>
                    <p className="text-2xl font-bold" style={{ color: dataCollectedPct > 50 ? '#16a34a' : theme.textPrimary }}>{dataCollectedPct}%</p>
                </div>
                <div className="p-4 rounded-xl" style={cardStyle}>
                    <p className="text-sm font-medium mb-1" style={{ color: theme.textMuted }}>Avg Quality</p>
                    <p className="text-2xl font-bold" style={{ color: avgQuality !== null ? (avgQuality >= 70 ? '#16a34a' : avgQuality >= 40 ? '#ca8a04' : '#dc2626') : theme.textMuted }}>
                        {avgQuality !== null ? `${avgQuality}%` : '--'}
                    </p>
                </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2">
                <button
                    onClick={handleExportCSV}
                    disabled={callLogs.length === 0}
                    className="px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg flex items-center gap-2"
                    style={{
                        background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.05)',
                        color: theme.textPrimary,
                        opacity: callLogs.length === 0 ? 0.5 : 1,
                    }}
                >
                    <Download size={16} />
                    Export CSV
                </button>
                <button
                    onClick={loadCallLogs}
                    className="px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                    style={{ background: theme.accentPrimary, color: 'white' }}
                >
                    Refresh
                </button>
            </div>

            {/* Table */}
            <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                {error ? (
                    <div className="p-8 text-center">
                        <p style={{ color: '#dc2626', marginBottom: '0.5rem' }}>Error: {error}</p>
                        <button
                            onClick={loadCallLogs}
                            style={{ color: theme.accentPrimary, cursor: 'pointer', background: 'none', border: 'none', textDecoration: 'underline' }}
                        >
                            Retry
                        </button>
                    </div>
                ) : loading ? (
                    <div className="p-8 text-center" style={{ color: theme.textMuted }}>
                        Loading call logs...
                    </div>
                ) : callLogs.length === 0 ? (
                    <div className="p-8 text-center" style={{ color: theme.textMuted }}>
                        <Phone size={48} className="mx-auto mb-4" style={{ opacity: 0.3 }} />
                        <p>No call logs found for this location.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                }}
                            >
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>DATE/TIME</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>FROM</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>DURATION</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>DATA</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>QUALITY</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}>RECORDING</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textMuted }}></th>
                                </tr>
                            </thead>
                            <tbody>
                                {callLogs.map((log, index) => {
                                    const isExpanded = expandedRow === log.id;
                                    const transcript = Array.isArray(log.transcript) ? log.transcript : [];
                                    const hasRecording = !!(log.recordingUrl && log.callSid);
                                    const recordingUrl = hasRecording ? `${API_BASE_URL}/api/twilio/recording/${log.callSid}` : null;

                                    return (
                                        <Fragment key={log.id}>
                                            <tr
                                                onClick={() => setExpandedRow(isExpanded ? null : log.id)}
                                                style={{
                                                    borderBottom: !isExpanded && index < callLogs.length - 1
                                                        ? `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'}`
                                                        : 'none',
                                                    cursor: 'pointer',
                                                }}
                                                className="hover:bg-opacity-50 transition-colors"
                                            >
                                                <td className="px-4 py-3 text-sm" style={{ color: theme.textMuted }}>
                                                    {formatDate(log.createdAt)}
                                                </td>
                                                <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimary }}>
                                                    {log.fromNumber || 'Unknown'}
                                                </td>
                                                <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimary }}>
                                                    <div className="flex items-center gap-1">
                                                        <Clock size={14} style={{ color: theme.textMuted }} />
                                                        {formatDuration(log.duration)}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {log.patientDataCollected ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: '#dcfce7', color: '#16a34a' }}>
                                                            <CheckCircle size={12} /> Yes
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: '#f3f4f6', color: '#6b7280' }}>
                                                            <XCircle size={12} /> No
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <QualityBadge score={log.qualityScore} />
                                                </td>
                                                <td className="px-4 py-3">
                                                    {hasRecording ? (
                                                        <Mic size={16} style={{ color: theme.accentPrimary }} />
                                                    ) : (
                                                        <span style={{ color: theme.textMuted }}>—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    {isExpanded ? (
                                                        <ChevronUp size={16} style={{ color: theme.textMuted }} />
                                                    ) : (
                                                        <ChevronDown size={16} style={{ color: theme.textMuted }} />
                                                    )}
                                                </td>
                                            </tr>

                                            {/* Expanded Row */}
                                            {isExpanded && (
                                                <tr>
                                                    <td
                                                        colSpan={7}
                                                        style={{
                                                            padding: '1rem 1.5rem',
                                                            background: theme.name === 'dark' ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.02)',
                                                            borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`,
                                                        }}
                                                    >
                                                        <div className="space-y-4">
                                                            {/* Quality Score Breakdown */}
                                                            {log.qualityScore && (
                                                                <div>
                                                                    <div className="flex items-center gap-2 mb-2">
                                                                        <Star size={16} style={{ color: theme.accentPrimary }} />
                                                                        <span className="text-sm font-medium" style={{ color: theme.textPrimary }}>Quality Score</span>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                                                        <div className="p-2 rounded-lg" style={{ background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)' }}>
                                                                            <p className="text-xs" style={{ color: theme.textMuted }}>Data Completeness</p>
                                                                            <p className="text-lg font-bold" style={{ color: log.qualityScore.data_completeness >= 70 ? '#16a34a' : log.qualityScore.data_completeness >= 40 ? '#ca8a04' : '#dc2626' }}>
                                                                                {log.qualityScore.data_completeness}%
                                                                            </p>
                                                                        </div>
                                                                        <div className="p-2 rounded-lg" style={{ background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)' }}>
                                                                            <p className="text-xs" style={{ color: theme.textMuted }}>Professionalism</p>
                                                                            <p className="text-lg font-bold" style={{ color: log.qualityScore.professionalism >= 70 ? '#16a34a' : log.qualityScore.professionalism >= 40 ? '#ca8a04' : '#dc2626' }}>
                                                                                {log.qualityScore.professionalism}%
                                                                            </p>
                                                                        </div>
                                                                        <div className="p-2 rounded-lg" style={{ background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)' }}>
                                                                            <p className="text-xs" style={{ color: theme.textMuted }}>Sentiment</p>
                                                                            <p className="text-sm font-semibold" style={{
                                                                                color: log.qualityScore.sentiment === 'positive' ? '#16a34a' : log.qualityScore.sentiment === 'negative' ? '#dc2626' : '#ca8a04'
                                                                            }}>
                                                                                {log.qualityScore.sentiment?.charAt(0).toUpperCase() + log.qualityScore.sentiment?.slice(1)}
                                                                            </p>
                                                                        </div>
                                                                        <div className="p-2 rounded-lg" style={{ background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)' }}>
                                                                            <p className="text-xs" style={{ color: theme.textMuted }}>Summary</p>
                                                                            <p className="text-xs" style={{ color: theme.textPrimary }}>{log.qualityScore.summary}</p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}

                                                            {/* Recording Player */}
                                                            {recordingUrl && (
                                                                <div>
                                                                    <div className="flex items-center gap-2 mb-2">
                                                                        <Mic size={16} style={{ color: theme.accentPrimary }} />
                                                                        <span className="text-sm font-medium" style={{ color: theme.textPrimary }}>Recording</span>
                                                                    </div>
                                                                    <audio controls src={recordingUrl} style={{ width: '100%', height: '36px' }} />
                                                                    <a
                                                                        href={recordingUrl}
                                                                        download={`recording_${log.callSid}.mp3`}
                                                                        className="inline-flex items-center gap-1 mt-1 text-xs"
                                                                        style={{ color: theme.accentPrimary, textDecoration: 'none' }}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                    >
                                                                        <Download size={12} /> Download MP3
                                                                    </a>
                                                                </div>
                                                            )}

                                                            {/* Transcript */}
                                                            <div>
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <MessageSquare size={16} style={{ color: theme.accentPrimary }} />
                                                                    <span className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                                                        Transcript ({transcript.length} entries)
                                                                    </span>
                                                                </div>

                                                                {transcript.length === 0 ? (
                                                                    <p className="text-sm" style={{ color: theme.textMuted, fontStyle: 'italic' }}>
                                                                        No transcript available.
                                                                    </p>
                                                                ) : (
                                                                    <div
                                                                        style={{
                                                                            maxHeight: '250px',
                                                                            overflowY: 'auto',
                                                                            borderRadius: '0.5rem',
                                                                            background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.8)',
                                                                            padding: '0.75rem',
                                                                        }}
                                                                    >
                                                                        {transcript.map((entry, i) => (
                                                                            <div
                                                                                key={i}
                                                                                style={{
                                                                                    display: 'flex',
                                                                                    gap: '0.5rem',
                                                                                    padding: '0.35rem 0',
                                                                                    borderBottom: i < transcript.length - 1
                                                                                        ? `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`
                                                                                        : 'none',
                                                                                }}
                                                                            >
                                                                                <span
                                                                                    style={{
                                                                                        flexShrink: 0,
                                                                                        padding: '0.1rem 0.4rem',
                                                                                        borderRadius: '0.2rem',
                                                                                        fontSize: '0.65rem',
                                                                                        fontWeight: 600,
                                                                                        background: entry.role === 'assistant' ? `${theme.accentPrimary}20` : 'rgba(100,100,100,0.15)',
                                                                                        color: entry.role === 'assistant' ? theme.accentPrimary : theme.textMuted,
                                                                                    }}
                                                                                >
                                                                                    {entry.role === 'assistant' ? 'Maya' : 'Caller'}
                                                                                </span>
                                                                                <div style={{ flex: 1 }}>
                                                                                    <p style={{ fontSize: '0.8rem', color: theme.textPrimary, margin: 0, lineHeight: 1.4 }}>
                                                                                        {entry.text}
                                                                                    </p>
                                                                                    {entry.ts && (
                                                                                        <span style={{ fontSize: '0.65rem', color: theme.textMuted }}>
                                                                                            {formatTime(entry.ts)}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

