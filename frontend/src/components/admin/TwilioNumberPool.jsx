import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
    getTwilioPool,
    searchTwilioNumbers,
    purchaseNumbers,
} from '../../services/adminService';
import {
    Phone, Plus, Search, Loader, CheckCircle, Clock, Hash
} from 'lucide-react';

export default function TwilioNumberPool() {
    const { theme } = useTheme();
    const [pool, setPool] = useState({ numbers: [], available: 0, assigned: 0, total: 0 });
    const [loading, setLoading] = useState(true);
    const [searchResults, setSearchResults] = useState(null);
    const [searchCountry, setSearchCountry] = useState('US');
    const [searchAreaCode, setSearchAreaCode] = useState('');
    const [purchasing, setPurchasing] = useState(false);
    const [purchaseCountry, setPurchaseCountry] = useState('US');
    const [purchaseQty, setPurchaseQty] = useState(3);
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        loadPool();
    }, []);

    const loadPool = async () => {
        setLoading(true);
        try {
            const data = await getTwilioPool();
            setPool(data);
        } catch (err) {
            console.error('Failed to load pool:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = async () => {
        setSearching(true);
        try {
            const data = await searchTwilioNumbers(searchCountry, searchAreaCode || undefined, 10);
            setSearchResults(data.numbers || []);
        } catch (err) {
            alert(`Search failed: ${err.message}`);
        } finally {
            setSearching(false);
        }
    };

    const handlePurchase = async () => {
        if (!confirm(`Purchase ${purchaseQty} numbers in ${purchaseCountry}? This will charge your Twilio account.`)) return;
        setPurchasing(true);
        try {
            const result = await purchaseNumbers(purchaseCountry, purchaseQty);
            alert(`Successfully purchased ${result.purchased} numbers!`);
            await loadPool();
            setSearchResults(null);
        } catch (err) {
            alert(`Purchase failed: ${err.message}`);
        } finally {
            setPurchasing(false);
        }
    };

    const card = {
        background: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.9)',
        border: `1px solid ${theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)'}`,
    };

    return (
        <div className="space-y-6">
            {/* Pool Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                    { label: 'Available', value: pool.available, color: '#16a34a', icon: CheckCircle },
                    { label: 'Assigned', value: pool.assigned, color: theme.accentPrimary, icon: Phone },
                    { label: 'Total', value: pool.total, color: theme.textPrimary, icon: Hash },
                ].map(({ label, value, color, icon: Icon }) => (
                    <div key={label} className="p-4 rounded-xl" style={card}>
                        <div className="flex items-center gap-2 mb-2">
                            <Icon size={18} style={{ color }} />
                            <p className="text-sm font-medium" style={{ color: theme.textPrimaryMuted }}>{label}</p>
                        </div>
                        <p className="text-2xl font-bold" style={{ color }}>{value}</p>
                    </div>
                ))}
            </div>

            {/* Actions: Search & Purchase */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Search Available */}
                <div className="p-4 rounded-xl" style={card}>
                    <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                        Search Available Numbers
                    </h3>
                    <div className="flex gap-2 mb-3">
                        <select value={searchCountry} onChange={(e) => setSearchCountry(e.target.value)}
                            className="px-3 py-2 rounded-lg border text-sm" style={{ ...card, color: theme.text }}>
                            <option value="US">US</option>
                            <option value="IN">India</option>
                            <option value="GB">UK</option>
                            <option value="CA">Canada</option>
                        </select>
                        <input
                            type="text" placeholder="Area code (opt)"
                            value={searchAreaCode} onChange={(e) => setSearchAreaCode(e.target.value)}
                            className="px-3 py-2 rounded-lg border text-sm flex-1"
                            style={{ ...card, color: theme.text }}
                        />
                        <button onClick={handleSearch} disabled={searching}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-white flex items-center gap-1"
                            style={{ background: theme.accentPrimary }}>
                            {searching ? <Loader size={14} className="animate-spin" /> : <Search size={14} />}
                            Search
                        </button>
                    </div>
                    {searchResults && (
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                            {searchResults.length === 0 ? (
                                <p className="text-sm py-2" style={{ color: theme.textPrimaryMuted }}>No numbers found.</p>
                            ) : searchResults.map((num, i) => (
                                <div key={i} className="flex justify-between items-center py-1.5 px-2 rounded text-sm" style={{
                                    background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                                }}>
                                    <span className="font-mono" style={{ color: theme.textPrimary }}>{num.phoneNumber}</span>
                                    <span className="text-xs" style={{ color: theme.textPrimaryMuted }}>{num.region}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Purchase to Pool */}
                <div className="p-4 rounded-xl" style={card}>
                    <h3 className="font-semibold mb-3" style={{ color: theme.textPrimary }}>
                        Purchase Numbers to Pool
                    </h3>
                    <div className="flex gap-2 mb-3">
                        <select value={purchaseCountry} onChange={(e) => setPurchaseCountry(e.target.value)}
                            className="px-3 py-2 rounded-lg border text-sm" style={{ ...card, color: theme.text }}>
                            <option value="US">US</option>
                            <option value="IN">India</option>
                            <option value="GB">UK</option>
                            <option value="CA">Canada</option>
                        </select>
                        <input
                            type="number" min="1" max="20" value={purchaseQty}
                            onChange={(e) => setPurchaseQty(parseInt(e.target.value) || 1)}
                            className="px-3 py-2 rounded-lg border text-sm w-20"
                            style={{ ...card, color: theme.text }}
                        />
                        <button onClick={handlePurchase} disabled={purchasing}
                            className="px-4 py-2 rounded-lg text-sm font-medium text-white flex items-center gap-1"
                            style={{ background: '#16a34a' }}>
                            {purchasing ? <Loader size={14} className="animate-spin" /> : <Plus size={14} />}
                            Purchase
                        </button>
                    </div>
                    <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>
                        Numbers will be purchased from Twilio and added to the available pool for assignment.
                    </p>
                </div>
            </div>

            {/* Pool Numbers Table */}
            <div className="rounded-2xl overflow-hidden" style={card}>
                <div className="p-4 border-b" style={{ borderColor: theme.name === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)' }}>
                    <h3 className="font-semibold" style={{ color: theme.textPrimary }}>Number Pool</h3>
                </div>
                {loading ? (
                    <div className="p-8 text-center">
                        <Loader size={24} className="animate-spin mx-auto" style={{ color: theme.textPrimaryMuted }} />
                    </div>
                ) : (pool.numbers || []).length === 0 ? (
                    <div className="p-8 text-center" style={{ color: theme.textPrimaryMuted }}>
                        No numbers in pool. Purchase some to get started.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr style={{ background: theme.name === 'dark' ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }}>
                                    {['Phone Number', 'Country', 'Region', 'Status', 'Assigned To', 'Date'].map((h) => (
                                        <th key={h} className="px-4 py-3 text-left text-xs font-medium" style={{ color: theme.textPrimaryMuted }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {(pool.numbers || []).map((num) => (
                                    <tr key={num.id} className="border-t" style={{ borderColor: theme.name === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}>
                                        <td className="px-4 py-3 font-mono text-sm" style={{ color: theme.textPrimary }}>{num.phone_number}</td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>{num.country_code}</td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>{num.region || '—'}</td>
                                        <td className="px-4 py-3">
                                            <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{
                                                background: num.status === 'available' ? '#dcfce7' : '#e0f2fe',
                                                color: num.status === 'available' ? '#16a34a' : '#0284c7',
                                            }}>
                                                {num.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            {num.assigned_to_location ? num.assigned_to_location.substring(0, 8) + '...' : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-sm" style={{ color: theme.textPrimaryMuted }}>
                                            {num.created_at ? new Date(num.created_at).toLocaleDateString() : '—'}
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
