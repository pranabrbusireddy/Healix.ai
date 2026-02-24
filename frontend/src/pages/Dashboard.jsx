/**
 * DEPRECATED: Legacy Dashboard page
 * This component queried the old 'appointments' table which no longer exists.
 * Use ClinicAdminDashboard or DeveloperAdminDashboard instead.
 * Kept for reference only - not routed in App.jsx.
 */

import { useTheme } from '../context/ThemeContext';

export default function Dashboard() {
    const { theme } = useTheme();

    return (
        <div className="min-h-screen flex items-center justify-center" style={{ background: theme?.bgPrimary || '#000' }}>
            <div className="text-center p-8">
                <h1 className="text-2xl font-bold mb-4" style={{ color: theme?.textPrimary || '#fff' }}>
                    This dashboard has been deprecated
                </h1>
                <p style={{ color: theme?.textPrimaryMuted || '#999' }}>
                    Please use the Clinic Admin or Platform Admin dashboards instead.
                </p>
                <a
                    href="/auth"
                    className="inline-block mt-4 px-6 py-3 rounded-lg font-medium"
                    style={{ background: theme?.accentPrimary || '#06b6d4', color: 'white' }}
                >
                    Go to Login
                </a>
            </div>
        </div>
    );
}
