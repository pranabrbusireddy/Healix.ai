/**
 * DEPRECATED: Legacy Admin Dashboard
 * This component used appointment scheduling (Dentrix, Google Calendar)
 * and hardcoded location references (Belle Mead Dental, Reddington Dental).
 *
 * Replaced by:
 * - ClinicAdminDashboard.jsx (for org_owner / clinic_admin / staff)
 * - DeveloperAdminDashboard.jsx (for platform_admin)
 *
 * Kept for reference only - not routed in App.jsx.
 */

import { useTheme } from '../context/ThemeContext';

export default function AdminDashboard() {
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
            </div>
        </div>
    );
}
