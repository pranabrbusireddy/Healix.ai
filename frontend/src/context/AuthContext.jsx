import { createContext, useContext, useState, useEffect } from 'react';
import * as authService from '../services/authService';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedLocationId, setSelectedLocationIdState] = useState(null);
    const [locations, setLocations] = useState([]);
    const [allOrgs, setAllOrgs] = useState([]);

    const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

    /**
     * Helper: make an authenticated fetch request to the backend.
     * Automatically injects the Supabase JWT in the Authorization header.
     */
    const authenticatedFetch = async (url, options = {}) => {
        const { data: { session } } = await supabase.auth.getSession();
        return fetch(url, {
            ...options,
            headers: {
                ...options.headers,
                'Authorization': session?.access_token ? `Bearer ${session.access_token}` : '',
                'Content-Type': 'application/json',
            },
        });
    };

    // Fetch locations for the user's org
    const fetchLocations = async (orgId) => {
        if (!orgId) return;
        try {
            const res = await authenticatedFetch(`${API_BASE}/api/org/locations/${orgId}`);
            if (res.ok) {
                const data = await res.json();
                setLocations(data.locations || []);
            }
        } catch (err) {
            console.error('Failed to fetch locations:', err);
        }
    };

    // Platform admin: fetch all orgs and all locations
    const fetchAllOrgs = async () => {
        try {
            const res = await authenticatedFetch(`${API_BASE}/api/admin/clinics?limit=200`);
            if (res.ok) {
                const data = await res.json();
                const orgs = data.clinics || [];
                setAllOrgs(orgs);
                // Flatten all locations from all orgs for the locations dropdown
                const allLocs = orgs.flatMap(org =>
                    (org.clinic_locations || []).map(loc => ({
                        ...loc,
                        orgName: org.name,
                        org_id: org.id,
                    }))
                );
                setLocations(allLocs);
            }
        } catch (err) {
            console.error('Failed to fetch all orgs:', err);
        }
    };

    useEffect(() => {
        let isMounted = true;
        let subscription = null;

        const checkSession = async () => {
            try {
                const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error('Session check timeout')), 5000)
                );

                const sessionPromise = authService.getSession();
                const session = await Promise.race([sessionPromise, timeoutPromise]).catch(() => null);

                if (isMounted && session) {
                    setUser(session);

                    // Set default location
                    const saved = authService.getSelectedLocation();
                    if (saved) {
                        setSelectedLocationIdState(saved);
                    } else if (session.locationIds?.length > 0) {
                        setSelectedLocationIdState(session.locationIds[0]);
                    }

                    // Fetch locations: platform admin gets all orgs, others get their org
                    if (session.role === 'platform_admin') {
                        fetchAllOrgs();
                    } else if (session.orgId) {
                        fetchLocations(session.orgId);
                    }
                }
            } catch (error) {
                console.error('Session check error:', error);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        checkSession();

        try {
            const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
                if (!isMounted) return;
                // Auth state change handled

                if (event === 'SIGNED_OUT') {
                    setUser(null);
                    setSelectedLocationIdState(null);
                    setLocations([]);
                }
            });
            subscription = data?.subscription;
        } catch (e) {
            console.error('Failed to set up auth listener:', e);
        }

        return () => {
            isMounted = false;
            subscription?.unsubscribe();
        };
    }, []);

    /**
     * Login
     */
    const login = async (email, password) => {
        const session = await authService.login(email, password);

        setUser(session);

        const saved = authService.getSelectedLocation();
        if (saved) {
            setSelectedLocationIdState(saved);
        } else if (session.locationIds?.length > 0) {
            setSelectedLocationIdState(session.locationIds[0]);
        }

        if (session.role === 'platform_admin') {
            fetchAllOrgs();
        } else if (session.orgId) {
            fetchLocations(session.orgId);
        }

        return session;
    };

    /**
     * Sign up
     */
    const signUp = async (userData) => {
        const result = await authService.signUp(userData);

        // If signup returned a session, set user state (mirror what login does)
        if (result.session) {
            setUser(result.session);

            const saved = authService.getSelectedLocation();
            if (saved) {
                setSelectedLocationIdState(saved);
            } else if (result.session.locationIds?.length > 0) {
                setSelectedLocationIdState(result.session.locationIds[0]);
            }

            if (result.session.role === 'platform_admin') {
                fetchAllOrgs();
            } else if (result.session.orgId) {
                fetchLocations(result.session.orgId);
            }
        }

        return result;
    };

    /**
     * Logout
     */
    const logout = () => {
        authService.logout();
        setUser(null);
        setSelectedLocationIdState(null);
        setLocations([]);
    };

    /**
     * Set selected location
     */
    const setSelectedLocation = (locationId) => {
        // Validate access: non-admin users can only select locations in their org
        if (user?.role !== 'platform_admin') {
            const hasAccess = user?.locationIds?.includes(locationId) ||
                locations.some(loc => loc.id === locationId && loc.org_id === user?.orgId);
            if (!hasAccess) {
                console.warn('User does not have access to location:', locationId);
                return;
            }
        }
        authService.setSelectedLocation(locationId);
        setSelectedLocationIdState(locationId);
    };

    /**
     * Get active location ID
     */
    const getActiveLocationId = () => {
        if (!user) return null;
        return selectedLocationId || user.locationIds?.[0] || null;
    };

    /**
     * Check if platform admin
     */
    const isPlatformAdmin = () => {
        return user?.role === 'platform_admin';
    };

    /**
     * Check if org owner
     */
    const isOrgOwner = () => {
        return user?.role === 'org_owner';
    };

    /**
     * Check permission
     */
    const hasPermission = (permission) => {
        return user?.permissions?.[permission] === true;
    };

    const value = {
        user,
        loading,
        isAuthenticated: !!user,
        selectedLocationId,
        locations,
        allOrgs,
        setSelectedLocation,
        getActiveLocationId,
        authenticatedFetch,
        login,
        signUp,
        logout,
        isPlatformAdmin,
        isOrgOwner,
        hasPermission,
        // Legacy aliases for compatibility
        selectedClinic: selectedLocationId,
        setSelectedClinic: setSelectedLocation,
        getActiveClinicId: getActiveLocationId,
        isMasterAdmin: isPlatformAdmin,
        isDeveloperAdmin: isPlatformAdmin,
        isClinicAdmin: isOrgOwner,
    };

    if (loading) {
        return (
            <div style={{
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#000000'
            }}>
                <div style={{
                    width: '40px',
                    height: '40px',
                    border: '3px solid rgba(255,255,255,0.1)',
                    borderTopColor: '#06b6d4',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite'
                }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
        );
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
