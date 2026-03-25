import { useState, useRef, useEffect } from 'react';
import { X, Mic, Download, Search, Clock, MessageSquare, Phone, Mail, Shield, FileText, Pill, MessageCircle } from 'lucide-react';
import PrescriptionForm from './PrescriptionForm';
import SendWhatsAppModal from './SendWhatsAppModal';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * InquiryDetailModal
 * Shows full inquiry details including patient info, call recording, and transcript
 */
export default function InquiryDetailModal({ inquiry, isOpen, onClose, theme, locationId, orgId, specialtyKey }) {
    const [transcriptSearch, setTranscriptSearch] = useState('');
    const [showPrescriptionForm, setShowPrescriptionForm] = useState(false);
    const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
    const modalRef = useRef(null);

    // Close on Escape key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isOpen, onClose]);

    if (!isOpen || !inquiry) return null;

    const transcript = Array.isArray(inquiry.transcript) ? inquiry.transcript : [];
    const callIdentifier = inquiry.callId || inquiry.callSid;
    const hasRecording = !!(inquiry.recordingUrl && callIdentifier);
    const recordingUrl = hasRecording ? `${API_BASE_URL}/api/twilio/recording/${callIdentifier}` : null;

    // Filter transcript by search term
    const filteredTranscript = transcript.filter(entry => {
        if (!transcriptSearch) return true;
        return entry.text?.toLowerCase().includes(transcriptSearch.toLowerCase());
    });

    // Highlight search matches in text
    const highlightText = (text) => {
        if (!transcriptSearch || !text) return text;
        const parts = text.split(new RegExp(`(${transcriptSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
        return parts.map((part, i) =>
            part.toLowerCase() === transcriptSearch.toLowerCase()
                ? <mark key={i} style={{ background: '#fde68a', color: '#000', borderRadius: '2px', padding: '0 2px' }}>{part}</mark>
                : part
        );
    };

    // Format timestamp
    const formatTime = (ts) => {
        if (!ts) return '';
        try {
            const date = new Date(ts);
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        } catch {
            return '';
        }
    };

    const formatDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        try {
            const date = new Date(timestamp);
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
        } catch {
            return 'N/A';
        }
    };

    // Status badge
    const statusColors = {
        new: { bg: '#fef2f2', color: '#dc2626' },
        contacted: { bg: '#fef9c3', color: '#ca8a04' },
        scheduled: { bg: '#dcfce7', color: '#16a34a' },
        cancelled: { bg: '#f3f4f6', color: '#6b7280' }
    };
    const statusStyle = statusColors[inquiry.status] || statusColors.new;

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 50,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1rem',
            }}
        >
            {/* Backdrop */}
            <div
                onClick={onClose}
                style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(0, 0, 0, 0.6)',
                    backdropFilter: 'blur(4px)',
                }}
            />

            {/* Modal */}
            <div
                ref={modalRef}
                style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: '720px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    borderRadius: '1rem',
                    background: theme.name === 'dark' ? '#1a1a2e' : '#ffffff',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                    boxShadow: '0 25px 50px rgba(0,0,0,0.3)',
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '1.25rem 1.5rem',
                        borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: theme.textPrimary, margin: 0 }}>
                            {inquiry.firstName} {inquiry.lastName}
                        </h2>
                        <span
                            style={{
                                padding: '0.25rem 0.75rem',
                                borderRadius: '9999px',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                background: statusStyle.bg,
                                color: statusStyle.color,
                            }}
                        >
                            {inquiry.status?.charAt(0).toUpperCase() + inquiry.status?.slice(1)}
                        </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <button
                            onClick={() => setShowWhatsAppModal(true)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                padding: '0.35rem 0.75rem', borderRadius: '0.5rem',
                                fontSize: '0.75rem', fontWeight: 600,
                                border: '1px solid #25D366',
                                background: '#25D36610',
                                color: '#25D366',
                                cursor: 'pointer',
                            }}
                        >
                            <MessageCircle size={14} /> Send WhatsApp
                        </button>
                        <button
                            onClick={() => setShowPrescriptionForm(true)}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                padding: '0.35rem 0.75rem', borderRadius: '0.5rem',
                                fontSize: '0.75rem', fontWeight: 600,
                                border: `1px solid ${theme.accentPrimary}`,
                                background: `${theme.accentPrimary}10`,
                                color: theme.accentPrimary,
                                cursor: 'pointer',
                            }}
                        >
                            <Pill size={14} /> Create Prescription
                        </button>
                        <button
                            onClick={onClose}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: theme.textMuted,
                                padding: '0.25rem',
                                borderRadius: '0.5rem',
                            }}
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Patient Info Grid */}
                <div style={{ padding: '1.25rem 1.5rem' }}>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: '1rem',
                        }}
                    >
                        <InfoCard icon={Phone} label="Phone" value={inquiry.phoneNumber || 'N/A'} theme={theme} />
                        <InfoCard icon={Mail} label="Email" value={inquiry.email || 'N/A'} theme={theme} />
                        <InfoCard icon={Shield} label="Insurance" value={inquiry.insuranceProvider || 'N/A'} theme={theme} />
                        <InfoCard icon={FileText} label="Reason for Visit" value={inquiry.reasonForVisit || 'N/A'} theme={theme} />
                    </div>

                    <div
                        style={{
                            display: 'flex',
                            gap: '1.5rem',
                            marginTop: '0.75rem',
                            fontSize: '0.8rem',
                            color: theme.textMuted,
                        }}
                    >
                        <span>Date: {formatDate(inquiry.createdAt)}</span>
                        {inquiry.callDuration > 0 && <span>Duration: {Math.floor(inquiry.callDuration / 60)}m {Math.floor(inquiry.callDuration % 60)}s</span>}
                        {inquiry.callSource && <span>Source: {inquiry.callSource.replace('_', ' ')}</span>}
                    </div>
                </div>

                {/* Call Recording */}
                <div
                    style={{
                        padding: '1rem 1.5rem',
                        borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                        <Mic size={18} style={{ color: theme.accentPrimary }} />
                        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: theme.textPrimary, margin: 0 }}>
                            Call Recording
                        </h3>
                    </div>

                    {recordingUrl ? (
                        <div>
                            <audio
                                controls
                                src={recordingUrl}
                                style={{
                                    width: '100%',
                                    borderRadius: '0.5rem',
                                    height: '40px',
                                }}
                            />
                            <a
                                href={recordingUrl}
                                download={`recording_${callIdentifier}.mp3`}
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    marginTop: '0.5rem',
                                    fontSize: '0.8rem',
                                    color: theme.accentPrimary,
                                    textDecoration: 'none',
                                }}
                            >
                                <Download size={14} />
                                Download MP3
                            </a>
                        </div>
                    ) : (
                        <p style={{ fontSize: '0.85rem', color: theme.textMuted, fontStyle: 'italic' }}>
                            No recording available for this inquiry.
                        </p>
                    )}
                </div>

                {/* Transcript */}
                <div
                    style={{
                        padding: '1rem 1.5rem 1.5rem',
                        borderTop: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <MessageSquare size={18} style={{ color: theme.accentPrimary }} />
                            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: theme.textPrimary, margin: 0 }}>
                                Transcript ({transcript.length} entries)
                            </h3>
                        </div>

                        {transcript.length > 0 && (
                            <div style={{ position: 'relative', width: '200px' }}>
                                <Search
                                    size={14}
                                    style={{
                                        position: 'absolute',
                                        left: '0.5rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        color: theme.textMuted,
                                    }}
                                />
                                <input
                                    type="text"
                                    placeholder="Search transcript..."
                                    value={transcriptSearch}
                                    onChange={(e) => setTranscriptSearch(e.target.value)}
                                    style={{
                                        width: '100%',
                                        paddingLeft: '1.75rem',
                                        paddingRight: '0.5rem',
                                        paddingTop: '0.35rem',
                                        paddingBottom: '0.35rem',
                                        borderRadius: '0.5rem',
                                        fontSize: '0.8rem',
                                        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                                        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)',
                                        color: theme.textPrimary,
                                        outline: 'none',
                                    }}
                                />
                            </div>
                        )}
                    </div>

                    {transcript.length === 0 ? (
                        <p style={{ fontSize: '0.85rem', color: theme.textMuted, fontStyle: 'italic' }}>
                            No transcript available for this inquiry.
                        </p>
                    ) : (
                        <div
                            style={{
                                maxHeight: '300px',
                                overflowY: 'auto',
                                borderRadius: '0.5rem',
                                background: theme.name === 'dark' ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.02)',
                                padding: '0.75rem',
                            }}
                        >
                            {filteredTranscript.length === 0 ? (
                                <p style={{ fontSize: '0.85rem', color: theme.textMuted, textAlign: 'center', padding: '1rem 0' }}>
                                    No matches found for &quot;{transcriptSearch}&quot;
                                </p>
                            ) : (
                                filteredTranscript.map((entry, index) => (
                                    <div
                                        key={index}
                                        style={{
                                            display: 'flex',
                                            gap: '0.75rem',
                                            padding: '0.5rem 0',
                                            borderBottom: index < filteredTranscript.length - 1
                                                ? `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'}`
                                                : 'none',
                                        }}
                                    >
                                        <div style={{ flexShrink: 0 }}>
                                            <span
                                                style={{
                                                    display: 'inline-block',
                                                    padding: '0.15rem 0.5rem',
                                                    borderRadius: '0.25rem',
                                                    fontSize: '0.7rem',
                                                    fontWeight: 600,
                                                    background: entry.role === 'assistant' ? `${theme.accentPrimary}20` : 'rgba(100,100,100,0.15)',
                                                    color: entry.role === 'assistant' ? theme.accentPrimary : theme.textMuted,
                                                }}
                                            >
                                                {entry.role === 'assistant' ? 'Maya' : 'Caller'}
                                            </span>
                                        </div>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <p style={{ fontSize: '0.85rem', color: theme.textPrimary, margin: 0, lineHeight: 1.5 }}>
                                                {entry.text ? highlightText(entry.text) : <em style={{ color: theme.textMuted }}>No text</em>}
                                            </p>
                                            {entry.ts && (
                                                <span style={{ fontSize: '0.7rem', color: theme.textMuted, display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.2rem' }}>
                                                    <Clock size={10} />
                                                    {formatTime(entry.ts)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* WhatsApp Modal */}
            {showWhatsAppModal && (
                <SendWhatsAppModal
                    inquiry={inquiry}
                    locationId={locationId || inquiry?.locationId}
                    orgId={orgId || inquiry?.orgId}
                    onSuccess={() => setShowWhatsAppModal(false)}
                    onClose={() => setShowWhatsAppModal(false)}
                />
            )}

            {/* Prescription Form Modal */}
            {showPrescriptionForm && (
                <PrescriptionForm
                    inquiry={inquiry}
                    onSuccess={() => setShowPrescriptionForm(false)}
                    onClose={() => setShowPrescriptionForm(false)}
                    locationId={locationId || inquiry?.locationId}
                    orgId={orgId || inquiry?.orgId}
                    specialtyKey={specialtyKey}
                />
            )}
        </div>
    );
}

function InfoCard({ icon: Icon, label, value, theme }) {
    return (
        <div
            style={{
                padding: '0.75rem',
                borderRadius: '0.5rem',
                background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
            }}
        >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.25rem' }}>
                <Icon size={14} style={{ color: theme.textMuted }} />
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: theme.textMuted, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {label}
                </span>
            </div>
            <p style={{ fontSize: '0.9rem', color: theme.textPrimary, margin: 0, wordBreak: 'break-word' }}>
                {value}
            </p>
        </div>
    );
}
