import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sun, Moon, Menu, X, LogOut, Building2, ChevronDown } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

/**
 * Navigation Bar Component
 * Dynamic location dropdown populated from API
 */
export default function NavBar() {
    const { theme, themeName, toggleTheme } = useTheme();
    const {
        user, logout,
        selectedLocationId, setSelectedLocation,
        locations,
        isPlatformAdmin,
    } = useAuth();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/');
    };

    const getLocationDisplayName = (locationId) => {
        const loc = locations.find(l => l.id === locationId);
        return loc ? loc.name : locationId;
    };

    const getRoleDisplayName = () => {
        if (user?.role === 'platform_admin') return 'Platform Admin';
        if (user?.role === 'org_owner') return 'Organization Owner';
        if (user?.role === 'clinic_admin') return 'Clinic Admin';
        if (user?.role === 'staff') return 'Staff';
        return 'User';
    };

    return (
        <nav
            className="border-b backdrop-blur-md sticky top-0 z-50 transition-all duration-300"
            style={{
                backgroundColor: `${theme.bgPrimary}E6`,
                borderColor: theme.border
            }}
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between h-16">
                    {/* Logo & Portal Name */}
                    <div className="flex items-center">
                        <span
                            className="text-2xl font-semibold tracking-tight"
                            style={{ color: theme.textPrimary }}
                        >
                            Healix<span style={{ color: theme.accentPrimary }}>.ai</span>
                        </span>

                        {user && (
                            <div className="hidden md:flex items-center ml-6 gap-2">
                                <Building2 className="w-4 h-4" style={{ color: theme.textPrimaryMuted }} />
                                <span className="text-sm font-medium" style={{ color: theme.textPrimarySecondary }}>
                                    {user.role === 'platform_admin'
                                        ? 'Platform Admin'
                                        : getLocationDisplayName(selectedLocationId)}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Right Side */}
                    <div className="flex items-center gap-3">
                        {/* Location Switcher */}
                        {user && locations.length > 1 && (
                            <div className="hidden md:block relative">
                                <select
                                    value={selectedLocationId || ''}
                                    onChange={(e) => setSelectedLocation(e.target.value)}
                                    className="appearance-none px-4 py-2 pr-8 rounded-xl text-sm font-medium border focus:outline-none transition-all duration-300"
                                    style={{
                                        backgroundColor: `${theme.accentPrimary}15`,
                                        borderColor: `${theme.accentPrimary}30`,
                                        color: theme.accentPrimary
                                    }}
                                >
                                    {locations.map((loc) => (
                                        <option key={loc.id} value={loc.id}>
                                            {loc.name}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown
                                    className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none"
                                    style={{ color: theme.accentPrimary }}
                                />
                            </div>
                        )}

                        {/* User Info */}
                        {user && (
                            <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl"
                                style={{ backgroundColor: `${theme.textPrimary}05` }}>
                                <div className="text-right">
                                    <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                        {user.username}
                                    </p>
                                    <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>
                                        {getRoleDisplayName()}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Theme Toggle */}
                        <button
                            onClick={toggleTheme}
                            className="p-2.5 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95 flex-shrink-0"
                            style={{
                                backgroundColor: `${theme.textPrimary}08`,
                                color: theme.textPrimarySecondary
                            }}
                            title={`Switch to ${themeName === 'dark' ? 'light' : 'dark'} mode`}
                        >
                            {themeName === 'dark' ? (
                                <Sun className="w-5 h-5" />
                            ) : (
                                <Moon className="w-5 h-5" />
                            )}
                        </button>

                        {/* Logout Button */}
                        {user && (
                            <button
                                onClick={handleLogout}
                                className="hidden md:flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all duration-300 hover:scale-105 active:scale-95"
                                style={{
                                    backgroundColor: `${theme.error}15`,
                                    color: theme.error
                                }}
                            >
                                <LogOut className="w-4 h-4" />
                                <span>Logout</span>
                            </button>
                        )}

                        {/* Mobile Menu Button */}
                        <button
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="md:hidden p-2.5 rounded-xl transition-all duration-300 active:scale-95 flex-shrink-0"
                            style={{
                                backgroundColor: `${theme.textPrimary}08`,
                                color: theme.textPrimarySecondary
                            }}
                        >
                            {mobileMenuOpen ? (
                                <X className="w-5 h-5" />
                            ) : (
                                <Menu className="w-5 h-5" />
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Menu */}
            <div
                className={`md:hidden overflow-hidden transition-all duration-300 ease-out ${mobileMenuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                    }`}
                style={{ backgroundColor: theme.bgPrimary }}
            >
                <div className="px-4 py-3 space-y-2 border-t" style={{ borderColor: theme.border }}>
                    {/* User Info */}
                    {user && (
                        <div className="px-4 py-3 rounded-xl mb-2"
                            style={{ backgroundColor: `${theme.textPrimary}05` }}>
                            <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>
                                {user.username}
                            </p>
                            <p className="text-xs" style={{ color: theme.textPrimaryMuted }}>
                                {getRoleDisplayName()}
                            </p>
                        </div>
                    )}

                    {/* Location Switcher (Mobile) */}
                    {user && locations.length > 1 && (
                        <div className="px-4 py-3">
                            <p className="text-xs font-medium mb-2" style={{ color: theme.textPrimaryMuted }}>
                                VIEWING LOCATION
                            </p>
                            <select
                                value={selectedLocationId || ''}
                                onChange={(e) => {
                                    setSelectedLocation(e.target.value);
                                    setMobileMenuOpen(false);
                                }}
                                className="w-full px-4 py-2 rounded-xl text-sm font-medium border focus:outline-none"
                                style={{
                                    backgroundColor: `${theme.accentPrimary}15`,
                                    borderColor: `${theme.accentPrimary}30`,
                                    color: theme.accentPrimary
                                }}
                            >
                                {locations.map((loc) => (
                                    <option key={loc.id} value={loc.id}>
                                        {loc.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Logout Button */}
                    {user && (
                        <button
                            onClick={() => {
                                setMobileMenuOpen(false);
                                handleLogout();
                            }}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium transition-all duration-200"
                            style={{
                                backgroundColor: `${theme.error}15`,
                                color: theme.error
                            }}
                        >
                            <LogOut className="w-4 h-4" />
                            <span>Logout</span>
                        </button>
                    )}
                </div>
            </div>
        </nav>
    );
}
