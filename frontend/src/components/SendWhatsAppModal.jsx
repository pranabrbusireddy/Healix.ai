import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Send, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';
import { sendWhatsApp, sendPrescriptionWhatsApp } from '../services/whatsappService';

/**
 * SendWhatsAppModal
 * Two modes:
 *   - inquiry prop → freeform text message to patient
 *   - prescription prop → one-click prescription PDF delivery
 *
 * Props: { inquiry?, prescription?, locationId, orgId, onSuccess, onClose }
 */
export default function SendWhatsAppModal({ inquiry, prescription, locationId, orgId, onSuccess, onClose }) {
    const { authenticatedFetch, locations } = useAuth();
    const { theme } = useTheme();

    const isPrescriptionMode = !!prescription;

    // Resolve WhatsApp number from location
    const activeLocation = locations.find(l => l.id === locationId);
    const whatsappNumber = activeLocation?.whatsapp_number || '';

    const [toPhone, setToPhone] = useState('');
    const [body, setBody] = useState('');
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Pre-fill phone
    useEffect(() => {
        if (prescription?.patient_phone) {
            setToPhone(prescription.patient_phone);
        } else if (inquiry?.phoneNumber) {
            setToPhone(inquiry.phoneNumber);
        }
    }, [inquiry, prescription]);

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

    const handleSend = async () => {
        setError('');
        setSuccess('');

        if (!whatsappNumber) {
            setError('No WhatsApp number configured for this location.');
            return;
        }

        setSending(true);
        try {
            if (isPrescriptionMode) {
                const result = await sendPrescriptionWhatsApp(prescription.id, orgId, authenticatedFetch);
                setSuccess(`Prescription sent! (SID: ${result.messageSid?.slice(0, 12)}...)`);
            } else {
                if (!toPhone.trim()) { setError('Phone number is required'); setSending(false); return; }
                if (!body.trim()) { setError('Message body is required'); setSending(false); return; }
                const result = await sendWhatsApp({
                    locationId,
                    orgId,
                    toPhone: toPhone.trim(),
                    body: body.trim(),
                    messageType: 'text',
                    inquiryId: inquiry?.id,
                }, authenticatedFetch);
                setSuccess(`Message sent! (SID: ${result.messageSid?.slice(0, 12)}...)`);
            }
            onSuccess?.();
        } catch (e) {
            setError(e.message || 'Failed to send');
        } finally {
            setSending(false);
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
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            {/* Backdrop */}
            <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />

            {/* Modal */}
            <div style={{
                position: 'relative',
                width: '100%',
                maxWidth: isPrescriptionMode ? '480px' : '540px',
                borderRadius: '1rem',
                background: theme.name === 'dark' ? '#1a1a2e' : '#ffffff',
                border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                boxShadow: '0 25px 50px rgba(0,0,0,0.3)',
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '1rem 1.25rem',
                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: theme.textPrimary, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '1.2rem' }}>💬</span>
                        {isPrescriptionMode ? 'Send Prescription via WhatsApp' : 'Send WhatsApp Message'}
                    </h3>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.textMuted, padding: '0.25rem' }}>
                        <X size={20} />
                    </button>
                </div>

                <div style={{ padding: '1.25rem' }}>
                    {/* No WhatsApp number warning */}
                    {!whatsappNumber && (
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: '0.5rem',
                            padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '0.5rem',
                            background: '#fef9c3', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.85rem',
                        }}>
                            <AlertCircle size={16} />
                            Configure a WhatsApp number in Location Settings to enable messaging.
                        </div>
                    )}

                    {/* From number display */}
                    {whatsappNumber && (
                        <div style={{ marginBottom: '1rem' }}>
                            <label style={labelStyle}>From (WhatsApp Number)</label>
                            <div style={{
                                ...inputStyle,
                                background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                color: theme.textMuted,
                                fontFamily: 'monospace',
                            }}>
                                {whatsappNumber}
                            </div>
                        </div>
                    )}

                    {/* Error / Success */}
                    {error && (
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: '0.5rem',
                            padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '0.5rem',
                            background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.85rem',
                        }}>
                            <AlertCircle size={16} /> {error}
                        </div>
                    )}
                    {success && (
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: '0.5rem',
                            padding: '0.75rem 1rem', marginBottom: '1rem', borderRadius: '0.5rem',
                            background: '#dcfce7', border: '1px solid #bbf7d0', color: '#166534', fontSize: '0.85rem',
                        }}>
                            <CheckCircle2 size={16} /> {success}
                        </div>
                    )}

                    {isPrescriptionMode ? (
                        /* Prescription mode: summary + one-click send */
                        <div>
                            <div style={{
                                padding: '1rem',
                                borderRadius: '0.5rem',
                                background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                marginBottom: '1rem',
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                    <FileText size={16} style={{ color: theme.accentPrimary }} />
                                    <span style={{ fontWeight: 600, color: theme.textPrimary, fontSize: '0.9rem' }}>Prescription Summary</span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.85rem' }}>
                                    <div>
                                        <span style={{ color: theme.textMuted }}>Patient: </span>
                                        <span style={{ color: theme.textPrimary, fontWeight: 500 }}>{prescription.patient_name}</span>
                                    </div>
                                    <div>
                                        <span style={{ color: theme.textMuted }}>Phone: </span>
                                        <span style={{ color: theme.textPrimary, fontFamily: 'monospace' }}>{toPhone || 'N/A'}</span>
                                    </div>
                                    <div>
                                        <span style={{ color: theme.textMuted }}>Doctor: </span>
                                        <span style={{ color: theme.textPrimary }}>{prescription.doctor_name}</span>
                                    </div>
                                    <div>
                                        <span style={{ color: theme.textMuted }}>Medications: </span>
                                        <span style={{ color: theme.textPrimary }}>{prescription.medications?.length || 0}</span>
                                    </div>
                                </div>
                            </div>

                            {!toPhone && (
                                <div style={{
                                    padding: '0.6rem 1rem', marginBottom: '1rem', borderRadius: '0.5rem',
                                    background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '0.8rem',
                                }}>
                                    No patient phone number on this prescription. Add it first.
                                </div>
                            )}
                        </div>
                    ) : (
                        /* Inquiry mode: phone + textarea */
                        <div>
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={labelStyle}>To (Patient Phone)</label>
                                <input
                                    style={inputStyle}
                                    value={toPhone}
                                    onChange={e => setToPhone(e.target.value)}
                                    placeholder="+919876543210"
                                />
                            </div>
                            <div style={{ marginBottom: '1rem' }}>
                                <label style={labelStyle}>Message</label>
                                <textarea
                                    style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }}
                                    value={body}
                                    onChange={e => setBody(e.target.value)}
                                    placeholder="Type your message..."
                                    maxLength={1600}
                                />
                                <div style={{ textAlign: 'right', fontSize: '0.7rem', color: theme.textMuted, marginTop: '0.25rem' }}>
                                    {body.length} / 1600
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Actions */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <button
                            onClick={onClose}
                            disabled={sending}
                            style={{
                                padding: '0.6rem 1.25rem', borderRadius: '0.5rem',
                                fontSize: '0.875rem', fontWeight: 500,
                                border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
                                background: 'transparent', color: theme.textPrimary, cursor: 'pointer',
                            }}
                        >
                            {success ? 'Close' : 'Cancel'}
                        </button>
                        {!success && (
                            <button
                                onClick={handleSend}
                                disabled={sending || !whatsappNumber || (isPrescriptionMode && !toPhone)}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '0.4rem',
                                    padding: '0.6rem 1.25rem', borderRadius: '0.5rem',
                                    fontSize: '0.875rem', fontWeight: 600, border: 'none',
                                    background: '#25D366', color: '#fff', cursor: 'pointer',
                                    opacity: (sending || !whatsappNumber || (isPrescriptionMode && !toPhone)) ? 0.5 : 1,
                                }}
                            >
                                <Send size={16} />
                                {sending ? 'Sending...' : isPrescriptionMode ? 'Send Prescription PDF' : 'Send Message'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
