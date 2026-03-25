import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ArrowUpRight, ArrowDownLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { getWhatsAppLogs } from '../services/whatsappService';

const PAGE_SIZE = 30;

/**
 * WhatsAppLogsTab
 * Paginated table of WhatsApp messages with summary cards and filters.
 * Props: { locationId }
 */
export default function WhatsAppLogsTab({ locationId }) {
    const { authenticatedFetch } = useAuth();
    const { theme } = useTheme();

    const [logs, setLogs] = useState([]);
    const [total, setTotal] = useState(0);
    const [offset, setOffset] = useState(0);
    const [loading, setLoading] = useState(true);

    // Filters
    const [directionFilter, setDirectionFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    const fetchData = useCallback(async () => {
        if (!locationId) return;
        setLoading(true);
        try {
            const res = await getWhatsAppLogs(locationId, { limit: PAGE_SIZE, offset }, authenticatedFetch);
            setLogs(res.logs || []);
            setTotal(res.total || 0);
        } catch (e) {
            console.error('Failed to load WhatsApp logs:', e);
        } finally {
            setLoading(false);
        }
    }, [locationId, offset, authenticatedFetch]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Client-side filter (on current page)
    const filtered = logs.filter(log => {
        if (directionFilter !== 'all' && log.direction !== directionFilter) return false;
        if (statusFilter !== 'all' && log.status !== statusFilter) return false;
        return true;
    });

    // Summary cards — computed from all fetched logs (current page)
    const now = new Date();
    const thisMonth = logs.filter(l => {
        try { return new Date(l.created_at).getMonth() === now.getMonth(); }
        catch { return false; }
    });
    const totalMessages = thisMonth.length;
    const deliveredCount = thisMonth.filter(l => l.status === 'delivered' || l.status === 'read').length;
    const failedCount = thisMonth.filter(l => l.status === 'failed').length;
    const totalCost = thisMonth.reduce((sum, l) => sum + (parseFloat(l.estimated_cost) || 0), 0);

    const totalPages = Math.ceil(total / PAGE_SIZE);
    const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

    const formatDate = (ts) => {
        if (!ts) return '-';
        try {
            return new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch { return '-'; }
    };

    const statusBadge = (status) => {
        const map = {
            queued: { bg: '#f3f4f6', color: '#6b7280', label: 'Queued' },
            sent: { bg: '#dbeafe', color: '#2563eb', label: 'Sent' },
            delivered: { bg: '#dcfce7', color: '#16a34a', label: 'Delivered' },
            read: { bg: '#ccfbf1', color: '#0d9488', label: 'Read' },
            failed: { bg: '#fef2f2', color: '#dc2626', label: 'Failed' },
            received: { bg: '#ede9fe', color: '#7c3aed', label: 'Received' },
        };
        const s = map[status] || map.queued;
        return (
            <span style={{
                padding: '0.2rem 0.55rem', borderRadius: '9999px',
                fontSize: '0.7rem', fontWeight: 600,
                background: s.bg, color: s.color,
            }}>
                {s.label}
            </span>
        );
    };

    const typeBadge = (type) => {
        const map = {
            text: 'Text',
            template: 'Template',
            media: 'Media',
            prescription_pdf: 'Rx PDF',
        };
        return map[type] || type;
    };

    const cellStyle = {
        padding: '0.6rem 0.7rem',
        fontSize: '0.82rem',
        color: theme.textPrimary,
        borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'}`,
    };

    const headerCellStyle = {
        ...cellStyle,
        fontSize: '0.68rem',
        fontWeight: 700,
        color: theme.textMuted,
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
    };

    const cardStyle = {
        padding: '1rem 1.25rem',
        borderRadius: '0.75rem',
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.04)' : '#fff',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}`,
    };

    const filterBtnStyle = (active) => ({
        padding: '0.35rem 0.75rem',
        borderRadius: '9999px',
        fontSize: '0.75rem',
        fontWeight: 500,
        border: `1px solid ${active ? theme.accentPrimary : (theme.name === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)')}`,
        background: active ? `${theme.accentPrimary}15` : 'transparent',
        color: active ? theme.accentPrimary : theme.textMuted,
        cursor: 'pointer',
    });

    return (
        <div>
            {/* Summary Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div style={cardStyle}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: theme.textMuted, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                        Messages (this page)
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: theme.textPrimary }}>{totalMessages}</div>
                </div>
                <div style={cardStyle}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: theme.textMuted, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                        Delivered
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#16a34a' }}>{deliveredCount}</div>
                </div>
                <div style={cardStyle}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: theme.textMuted, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                        Failed
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: failedCount > 0 ? '#dc2626' : theme.textPrimary }}>{failedCount}</div>
                </div>
                <div style={cardStyle}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: theme.textMuted, textTransform: 'uppercase', marginBottom: '0.25rem' }}>
                        Est. Cost
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: theme.textPrimary }}>${totalCost.toFixed(4)}</div>
                </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: theme.textMuted, marginRight: '0.25rem' }}>Direction:</span>
                {['all', 'outbound', 'inbound'].map(d => (
                    <button key={d} onClick={() => setDirectionFilter(d)} style={filterBtnStyle(directionFilter === d)}>
                        {d === 'all' ? 'All' : d.charAt(0).toUpperCase() + d.slice(1)}
                    </button>
                ))}
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: theme.textMuted, marginLeft: '0.75rem', marginRight: '0.25rem' }}>Status:</span>
                {['all', 'delivered', 'sent', 'failed', 'read'].map(s => (
                    <button key={s} onClick={() => setStatusFilter(s)} style={filterBtnStyle(statusFilter === s)}>
                        {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                    </button>
                ))}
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
                            <th style={{ ...headerCellStyle, width: '36px', textAlign: 'center' }}></th>
                            <th style={headerCellStyle}>To / From</th>
                            <th style={headerCellStyle}>Type</th>
                            <th style={headerCellStyle}>Body</th>
                            <th style={headerCellStyle}>Status</th>
                            <th style={{ ...headerCellStyle, textAlign: 'right' }}>Cost</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={7} style={{ ...cellStyle, textAlign: 'center', padding: '2rem', color: theme.textMuted }}>
                                    Loading...
                                </td>
                            </tr>
                        ) : filtered.length === 0 ? (
                            <tr>
                                <td colSpan={7} style={{ ...cellStyle, textAlign: 'center', padding: '2rem', color: theme.textMuted }}>
                                    {logs.length === 0 ? 'No WhatsApp messages yet' : 'No messages match filters'}
                                </td>
                            </tr>
                        ) : (
                            filtered.map(log => (
                                <tr key={log.id}>
                                    <td style={{ ...cellStyle, whiteSpace: 'nowrap', fontSize: '0.78rem' }}>{formatDate(log.created_at)}</td>
                                    <td style={{ ...cellStyle, textAlign: 'center' }}>
                                        {log.direction === 'outbound'
                                            ? <ArrowUpRight size={14} style={{ color: '#2563eb' }} />
                                            : <ArrowDownLeft size={14} style={{ color: '#7c3aed' }} />
                                        }
                                    </td>
                                    <td style={{ ...cellStyle, fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                        {log.direction === 'outbound' ? log.to_number : log.from_number}
                                    </td>
                                    <td style={cellStyle}>
                                        <span style={{
                                            padding: '0.15rem 0.45rem', borderRadius: '0.25rem',
                                            fontSize: '0.7rem', fontWeight: 500,
                                            background: theme.name === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                            color: theme.textMuted,
                                        }}>
                                            {typeBadge(log.message_type)}
                                        </span>
                                    </td>
                                    <td style={{ ...cellStyle, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {log.body || <span style={{ color: theme.textMuted, fontStyle: 'italic' }}>—</span>}
                                    </td>
                                    <td style={cellStyle}>{statusBadge(log.status)}</td>
                                    <td style={{ ...cellStyle, textAlign: 'right', fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                        {parseFloat(log.estimated_cost) > 0
                                            ? `$${parseFloat(log.estimated_cost).toFixed(4)}`
                                            : <span style={{ color: theme.textMuted }}>Free</span>
                                        }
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
        </div>
    );
}
