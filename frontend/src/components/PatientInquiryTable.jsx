import { useState, useEffect } from 'react';
import { useTheme } from '../context/ThemeContext';
import { getInquiriesByClinic, updateInquiryStatus } from '../services/inquiryService';
import { Search, Filter, ChevronDown, Mail, Phone, Clock, CheckCircle, XCircle } from 'lucide-react';

/**
 * Patient Inquiry Table Component
 * Displays and manages patient inquiries with filtering and status updates
 */
export default function PatientInquiryTable({ clinicId }) {
    const { theme } = useTheme();

    const [inquiries, setInquiries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortBy, setSortBy] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState('desc');

    // Load inquiries
    useEffect(() => {
        loadInquiries();
    }, [clinicId, statusFilter]);

    const loadInquiries = async () => {
        setLoading(true);
        try {
            const options = {
                status: statusFilter === 'all' ? null : statusFilter,
                includeTest: false,
                orderByField: sortBy,
                orderDirection: sortOrder
            };

            const data = await getInquiriesByClinic(clinicId, options);
            setInquiries(data);
        } catch (error) {
            console.error('Error loading inquiries:', error);
        } finally {
            setLoading(false);
        }
    };

    // Handle status update
    const handleStatusUpdate = async (inquiryId, newStatus) => {
        try {
            await updateInquiryStatus(inquiryId, newStatus);
            // Reload inquiries
            await loadInquiries();
        } catch (error) {
            console.error('Error updating status:', error);
        }
    };

    // Filter inquiries by search term
    const filteredInquiries = inquiries.filter(inquiry => {
        if (!searchTerm) return true;

        const search = searchTerm.toLowerCase();
        return (
            inquiry.firstName?.toLowerCase().includes(search) ||
            inquiry.lastName?.toLowerCase().includes(search) ||
            inquiry.email?.toLowerCase().includes(search) ||
            inquiry.phoneNumber?.includes(searchTerm)
        );
    });

    // Status badge component
    const StatusBadge = ({ status }) => {
        const styles = {
            new: { bg: '#fef2f2', color: '#dc2626', icon: Clock },
            contacted: { bg: '#fef9c3', color: '#ca8a04', icon: Phone },
            scheduled: { bg: '#dcfce7', color: '#16a34a', icon: CheckCircle },
            cancelled: { bg: '#f3f4f6', color: '#6b7280', icon: XCircle }
        };

        const style = styles[status] || styles.new;
        const Icon = style.icon;

        return (
            <span
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium"
                style={{ background: style.bg, color: style.color }}
            >
                <Icon size={14} />
                {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
        );
    };

    // Format date
    const formatDate = (timestamp) => {
        if (!timestamp) return 'N/A';
        try {
            const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
        } catch {
            return 'N/A';
        }
    };

    return (
        <div className="space-y-4">
            {/* Controls */}
            <div className="flex flex-wrap gap-4 items-center justify-between">
                {/* Search */}
                <div className="flex-1 min-w-[200px] max-w-md relative">
                    <Search
                        className="absolute left-3 top-1/2 transform -translate-y-1/2"
                        size={20}
                        style={{ color: theme.textPrimaryMuted }}
                    />
                    <input
                        type="text"
                        placeholder="Search by name, email, or phone..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border focus:outline-none focus:ring-2"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.text
                        }}
                    />
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2">
                    <Filter size={20} style={{ color: theme.textPrimaryMuted }} />
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-4 py-2 rounded-lg border font-medium"
                        style={{
                            background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                            border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                            color: theme.text
                        }}
                    >
                        <option value="all">All Status</option>
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="scheduled">Scheduled</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>

                {/* Refresh Button */}
                <button
                    onClick={loadInquiries}
                    className="px-4 py-2 rounded-lg font-medium transition-all duration-300 hover:shadow-lg"
                    style={{
                        background: theme.accentPrimary,
                        color: 'white'
                    }}
                >
                    Refresh
                </button>
            </div>

            {/* Results Count */}
            <div style={{ color: theme.textPrimaryMuted }}>
                Showing {filteredInquiries.length} of {inquiries.length} inquiries
            </div>

            {/* Table */}
            <div
                className="rounded-2xl overflow-hidden"
                style={{
                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.9)',
                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                }}
            >
                {loading ? (
                    <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                        Loading inquiries...
                    </div>
                ) : filteredInquiries.length === 0 ? (
                    <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                        No inquiries found
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead
                                style={{
                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.02)',
                                    borderBottom: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`
                                }}
                            >
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        DATE/TIME
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        PATIENT
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        CONTACT
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        INSURANCE
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        REASON
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        STATUS
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>
                                        ACTIONS
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredInquiries.map((inquiry, index) => (
                                    <tr
                                        key={inquiry.id}
                                        style={{
                                            borderBottom: index < filteredInquiries.length - 1
                                                ? `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)'}`
                                                : 'none'
                                        }}
                                        className="hover:bg-opacity-50 transition-colors"
                                    >
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            {formatDate(inquiry.createdAt)}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div>
                                                <div className="font-medium" style={{ color: theme.textPrimary }}>
                                                    {inquiry.firstName} {inquiry.lastName}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2 text-sm" style={{ color: theme.textPrimary }}>
                                                    <Phone size={14} />
                                                    <a href={`tel:${inquiry.phoneNumber}`} className="hover:underline">
                                                        {inquiry.phoneNumber}
                                                    </a>
                                                </div>
                                                <div className="flex items-center gap-2 text-sm" style={{ color: theme.textPrimary }}>
                                                    <Mail size={14} />
                                                    <a href={`mailto:${inquiry.email}`} className="hover:underline">
                                                        {inquiry.email}
                                                    </a>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimary }}>
                                            {inquiry.insuranceProvider || 'N/A'}
                                        </td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimary }}>
                                            <div className="max-w-xs truncate" title={inquiry.reasonForVisit}>
                                                {inquiry.reasonForVisit}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <StatusBadge status={inquiry.status} />
                                        </td>
                                        <td className="px-4 py-3">
                                            <select
                                                value={inquiry.status}
                                                onChange={(e) => handleStatusUpdate(inquiry.id, e.target.value)}
                                                className="px-3 py-1 rounded-lg text-sm border"
                                                style={{
                                                    background: theme.name === 'dark' ? 'rgba(255, 255, 255, 0.05)' : 'white',
                                                    border: `1px solid ${theme.name === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'}`,
                                                    color: theme.text
                                                }}
                                            >
                                                <option value="new">New</option>
                                                <option value="contacted">Contacted</option>
                                                <option value="scheduled">Scheduled</option>
                                                <option value="cancelled">Cancelled</option>
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
