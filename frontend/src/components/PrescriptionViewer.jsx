import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { X, Download, Printer } from 'lucide-react';
import { getPrescriptionPdf } from '../services/prescriptionService';

/**
 * PrescriptionViewer
 * Modal that fetches and displays a prescription PDF in an iframe.
 * Props: { prescriptionId, onClose }
 */
export default function PrescriptionViewer({ prescriptionId, onClose }) {
    const { authenticatedFetch } = useAuth();
    const { theme } = useTheme();
    const [pdfUrl, setPdfUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let objectUrl = null;

        async function fetchPdf() {
            setLoading(true);
            setError('');
            try {
                const blob = await getPrescriptionPdf(prescriptionId, authenticatedFetch);
                objectUrl = URL.createObjectURL(blob);
                setPdfUrl(objectUrl);
            } catch (e) {
                setError(e.message || 'Failed to load PDF');
            } finally {
                setLoading(false);
            }
        }

        fetchPdf();

        return () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [prescriptionId, authenticatedFetch]);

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

    const handleDownload = () => {
        if (!pdfUrl) return;
        const a = document.createElement('a');
        a.href = pdfUrl;
        a.download = `prescription_${prescriptionId.slice(0, 8)}.pdf`;
        a.click();
    };

    const handlePrint = () => {
        if (!pdfUrl) return;
        const printWindow = window.open(pdfUrl, '_blank');
        if (printWindow) {
            printWindow.addEventListener('load', () => printWindow.print());
        }
    };

    return (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
            {/* Backdrop */}
            <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }} />

            {/* Modal */}
            <div style={{
                position: 'relative',
                width: '100%',
                maxWidth: '550px',
                height: '85vh',
                borderRadius: '1rem',
                background: theme.name === 'dark' ? '#1a1a2e' : '#ffffff',
                border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                boxShadow: '0 25px 50px rgba(0,0,0,0.4)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '0.75rem 1rem',
                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                    flexShrink: 0,
                }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: theme.textPrimary, margin: 0 }}>
                        Prescription PDF
                    </h3>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <button
                            onClick={handleDownload}
                            disabled={!pdfUrl}
                            title="Download"
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                padding: '0.4rem 0.75rem', borderRadius: '0.375rem',
                                fontSize: '0.8rem', fontWeight: 500,
                                border: `1px solid ${theme.accentPrimary}`,
                                background: 'transparent', color: theme.accentPrimary,
                                cursor: pdfUrl ? 'pointer' : 'default',
                                opacity: pdfUrl ? 1 : 0.4,
                            }}
                        >
                            <Download size={14} /> Download
                        </button>
                        <button
                            onClick={handlePrint}
                            disabled={!pdfUrl}
                            title="Print"
                            style={{
                                display: 'flex', alignItems: 'center', gap: '0.3rem',
                                padding: '0.4rem 0.75rem', borderRadius: '0.375rem',
                                fontSize: '0.8rem', fontWeight: 500,
                                border: `1px solid ${theme.textMuted}40`,
                                background: 'transparent', color: theme.textPrimary,
                                cursor: pdfUrl ? 'pointer' : 'default',
                                opacity: pdfUrl ? 1 : 0.4,
                            }}
                        >
                            <Printer size={14} /> Print
                        </button>
                        <button
                            onClick={onClose}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: theme.textMuted, padding: '0.25rem' }}
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* PDF Content */}
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#525659' }}>
                    {loading ? (
                        <div style={{ color: '#fff', fontSize: '0.9rem' }}>Loading PDF...</div>
                    ) : error ? (
                        <div style={{ color: '#fca5a5', fontSize: '0.9rem', textAlign: 'center', padding: '2rem' }}>
                            {error}
                        </div>
                    ) : (
                        <iframe
                            src={pdfUrl}
                            title="Prescription PDF"
                            style={{
                                width: '100%',
                                height: '100%',
                                border: 'none',
                            }}
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
