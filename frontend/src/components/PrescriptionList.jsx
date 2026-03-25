import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { FileText, Eye, Edit3, ChevronLeft, ChevronRight, Plus, Search, MessageCircle } from 'lucide-react';
import { listPrescriptions } from '../services/prescriptionService';
import PrescriptionForm from './PrescriptionForm';
import PrescriptionViewer from './PrescriptionViewer';
import SendWhatsAppModal from './SendWhatsAppModal';

const PAGE_SIZE = 15;

/**
 * PrescriptionList
 * Table of prescriptions for the current location with pagination.
 * Props: { locationId, orgId, specialtyKey }
 */
export default function PrescriptionList({ locationId, orgId, specialtyKey }) {
    const { authenticatedFetch } = useAuth();
    const { theme } = useTheme();

    const [prescriptions, setPrescriptions] = useState([]);
    const [total, setTotal] = useState(0);
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');

    // Modals
    const [showForm, setShowForm] = useState(false);
    const [editPrescription, setEditPrescription] = useState(null);
    const [viewPrescriptionId, setViewPrescriptionId] = useState(null);
    const [whatsappPrescription, setWhatsappPrescription] = useState(null);

    const fetchData = useCallback(async () => {
        if (!locationId) return;
        setLoading(true);
        try {
            const res = await listPrescriptions(locationId, PAGE_SIZE, offset, authenticatedFetch);
            setPrescriptions(res.prescriptions || []);
            setTotal(res.total || 0);
        } catch (e) {
            console.error('Failed to load prescriptions:', e);
        } finally {
            setLoading(false);
        }
    }, [locationId, offset, authenticatedFetch]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const filtered = searchTerm
        ? prescriptions.filter(p =>
            (p.patient_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (p.doctor_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (p.diagnosis || '').toLowerCase().includes(searchTerm.toLowerCase())
        )
        : prescriptions;

    const totalPages = Math.ceil(total / PAGE_SIZE);
    const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

    const formatDate = (ts) => {
        if (!ts) return '-';
        try {
            return new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch { return '-'; }
    };

    const statusBadge = (status) => {
        const map = {
            draft: { bg: '#fef9c3', color: '#ca8a04', label: 'Draft' },
            finalized: { bg: '#dcfce7', color: '#16a34a', label: 'Finalized' },
            sent: { bg: '#dbeafe', color: '#2563eb', label: 'Sent' },
            cancelled: { bg: '#f3f4f6', color: '#6b7280', label: 'Cancelled' },
        };
        const s = map[status] || map.draft;
        return (
            <span style={{
                padding: '0.2rem 0.6rem', borderRadius: '9999px',
                fontSize: '0.7rem', fontWeight: 600,
                background: s.bg, color: s.color,
            }}>
                {s.label}
            </span>
        );
    };

    const cellStyle = {
        padding: '0.7rem 0.75rem',
        fontSize: '0.85rem',
        color: theme.textPrimary,
        borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
    };

    const headerCellStyle = {
        ...cellStyle,
        fontSize: '0.7rem',
        fontWeight: 700,
        color: theme.textMuted,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
    };

    return (
        <div>
            {/* Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: '320px' }}>
                    <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: theme.textMuted }} />
                    <input
                        placeholder="Search prescriptions..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        style={{
                            width: '100%',
                            paddingLeft: '2rem', paddingRight: '0.75rem',
                            paddingTop: '0.5rem', paddingBottom: '0.5rem',
                            borderRadius: '0.5rem', fontSize: '0.85rem',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)'}`,
                            background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : '#fff',
                            color: theme.textPrimary, outline: 'none',
                        }}
                    />
                </div>
                <button
                    onClick={() => { setEditPrescription(null); setShowForm(true); }}
                    style={{
                        display: 'flex', alignItems: 'center', gap: '0.35rem',
                        padding: '0.5rem 1rem', borderRadius: '0.5rem',
                        fontSize: '0.85rem', fontWeight: 600, border: 'none',
                        background: theme.accentPrimary, color: '#fff', cursor: 'pointer',
                    }}
                >
                    <Plus size={16} /> New Prescription
                </button>
            </div>

            {/* Table */}
            <div style={{
                borderRadius: '0.75rem', overflow: 'hidden',
                border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
                background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : '#fff',
            }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr style={{ background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)' }}>
                            <th style={headerCellStyle}>Date</th>
                            <th style={headerCellStyle}>Patient</th>
                            <th style={headerCellStyle}>Doctor</th>
                            <th style={headerCellStyle}>Diagnosis</th>
                            <th style={headerCellStyle}>Status</th>
                            <th style={{ ...headerCellStyle, textAlign: 'right' }}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} style={{ ...cellStyle, textAlign: 'center', padding: '2rem', color: theme.textMuted }}>
                                    Loading...
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ ...cellStyle, textAlign: 'center', padding: '2rem', color: theme.textMuted }}>
                                    {searchTerm ? 'No matching prescriptions' : 'No prescriptions yet'}
                                </td>
                            </tr>
                        ) : (
                            filtered.map(rx => (
                                <tr
                                    key={rx.id}
                                    style={{ cursor: 'pointer' }}
                                    onMouseEnter={e => e.currentTarget.style.background = theme.name === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)'}
                                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >
                                    <td style={cellStyle}>{formatDate(rx.created_at)}</td>
                                    <td style={{ ...cellStyle, fontWeight: 500 }}>{rx.patient_name}</td>
                                    <td style={cellStyle}>{rx.doctor_name}</td>
                                    <td style={cellStyle}>
                                        {rx.diagnosis || '-'}
                                        {rx.diagnosis_code && (
                                            <span style={{ fontSize: '0.7rem', color: theme.textMuted, marginLeft: '0.35rem' }}>
                                                ({rx.diagnosis_code})
                                            </span>
                                        )}
                                    </td>
                                    <td style={cellStyle}>{statusBadge(rx.status)}</td>
                                    <td style={{ ...cellStyle, textAlign: 'right' }}>
                                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                                            <ActionBtn icon={Eye} label="View PDF" onClick={() => setViewPrescriptionId(rx.id)} theme={theme} />
                                            {rx.status === 'draft' && (
                                                <ActionBtn icon={Edit3} label="Edit" onClick={() => { setEditPrescription(rx); setShowForm(true); }} theme={theme} />
                                            )}
                                            {rx.status === 'finalized' && (
                                                <ActionBtn icon={MessageCircle} label="Send via WhatsApp" onClick={() => setWhatsappPrescription(rx)} theme={theme} color="#25D366" />
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
                    <button
                        disabled={offset === 0}
                        onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                            padding: '0.4rem 0.75rem', borderRadius: '0.5rem',
                            fontSize: '0.8rem', border: `1px solid ${theme.textMuted}30`,
                            background: 'transparent', color: theme.textPrimary,
                            cursor: offset === 0 ? 'default' : 'pointer',
                            opacity: offset === 0 ? 0.4 : 1,
                        }}
                    >
                        <ChevronLeft size={14} /> Prev
                    </button>
                    <span style={{ fontSize: '0.8rem', color: theme.textMuted }}>
                        Page {currentPage} of {totalPages}
                    </span>
                    <button
                        disabled={offset + PAGE_SIZE >= total}
                        onClick={() => setOffset(offset + PAGE_SIZE)}
                        style={{
                            display: 'flex', alignItems: 'center', gap: '0.25rem',
                            padding: '0.4rem 0.75rem', borderRadius: '0.5rem',
                            fontSize: '0.8rem', border: `1px solid ${theme.textMuted}30`,
                            background: 'transparent', color: theme.textPrimary,
                            cursor: offset + PAGE_SIZE >= total ? 'default' : 'pointer',
                            opacity: offset + PAGE_SIZE >= total ? 0.4 : 1,
                        }}
                    >
                        Next <ChevronRight size={14} />
                    </button>
                </div>
            )}

            {/* Modals */}
            {showForm && (
                <PrescriptionForm
                    prescription={editPrescription}
                    onSuccess={fetchData}
                    onClose={() => { setShowForm(false); setEditPrescription(null); }}
                    locationId={locationId}
                    orgId={orgId}
                    specialtyKey={specialtyKey}
                />
            )}

            {viewPrescriptionId && (
                <PrescriptionViewer
                    prescriptionId={viewPrescriptionId}
                    onClose={() => setViewPrescriptionId(null)}
                />
            )}

            {whatsappPrescription && (
                <SendWhatsAppModal
                    prescription={whatsappPrescription}
                    locationId={locationId}
                    orgId={orgId}
                    onSuccess={() => { setWhatsappPrescription(null); fetchData(); }}
                    onClose={() => setWhatsappPrescription(null)}
                />
            )}
        </div>
    );
}

function ActionBtn({ icon: Icon, label, onClick, theme, color }) {
    return (
        <button
            onClick={e => { e.stopPropagation(); onClick(); }}
            title={label}
            style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: '28px', height: '28px', borderRadius: '0.375rem',
                border: `1px solid ${color ? color + '40' : (theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)')}`,
                background: 'transparent', color: color || theme.textMuted, cursor: 'pointer',
            }}
        >
            <Icon size={14} />
        </button>
    );
}
