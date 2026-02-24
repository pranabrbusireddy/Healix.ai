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

    // Fetch locations for the user's org
    const fetchLocations = async (orgId) => {
        if (!orgId) return;
        try {
            const res = await fetch(`${API_BASE}/api/org/locations/${orgId}`);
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
            const res = await fetch(`${API_BASE}/api/admin/clinics?limit=200`);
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
                console.log('Auth state change:', event);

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
        console.log('AuthContext: Starting login...');
        const session = await authService.login(email, password);
        console.log('AuthContext: Login returned session:', session?.email, session?.role);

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

        console.log('AuthContext: State updated, returning session');
        return session;
    };

    /**
     * Sign up
     */
    const signUp = async (userData) => {
        return await authService.signUp(userData);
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
