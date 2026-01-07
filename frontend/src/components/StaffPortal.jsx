import { useState } from 'react';
import { Mail, FileText, CheckCircle, User, MapPin, Lock, Phone, Calendar, Clock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Staff portal for viewing and managing patient records
 * @param {Object} props
 * @param {Array<import('../types').PatientData>} props.patients - List of patient records
 */
export default function StaffPortal({ patients }) {
  const { theme } = useTheme();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    const staffPassword = import.meta.env.VITE_STAFF_PASSWORD;
    if (staffPassword && password === staffPassword) {
      setIsAuthenticated(true);
      setError(false);
    } else {
      setError(true);
    }
  };

  const handleSendReport = () => {
    const reportEmail = import.meta.env.VITE_REPORT_EMAIL || 'staff@example.com';
    const body = patients.map(p =>
      `Patient: ${p.firstName} ${p.lastName}\nLocation: ${p.location}\nEmail: ${p.email}\nPhone: ${p.phoneNumber}\nInsurance: ${p.insuranceProvider}\nReason: ${p.reasonForCall}\n\n`
    ).join('------------------\n');

    window.location.href = `mailto:${reportEmail}?subject=Daily Patient Intake Report&body=${encodeURIComponent(body)}`;
  };

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[600px] px-4" style={{ backgroundColor: theme.bgPrimary }}>
        <div className="w-full max-w-md p-8 rounded-2xl border" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
          <div className="flex justify-center mb-6">
            <div className="p-4 rounded-full" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
              <Lock className="w-6 h-6" style={{ color: theme.accentPrimary }} />
            </div>
          </div>

          <h2 className="text-2xl font-semibold text-center mb-2" style={{ color: theme.textPrimary }}>
            Staff Portal
          </h2>
          <p className="text-center text-sm mb-6" style={{ color: theme.textSecondary }}>
            Authorized personnel only. Enter your credentials to continue.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(false); }}
              placeholder="Access Code"
              className="w-full p-3 rounded-lg border focus:outline-none"
              style={{
                backgroundColor: theme.bgInput,
                borderColor: error ? theme.error : theme.border,
                color: theme.textPrimary
              }}
            />

            {error && (
              <div className="text-xs text-center py-2 px-3 rounded-lg" style={{ backgroundColor: theme.errorBg, color: theme.error }}>
                Invalid credentials
              </div>
            )}

            <button type="submit" className="w-full py-3 rounded-lg font-medium" style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}>
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Calculate quick stats
  const todayCount = patients.filter(p => new Date(p.timestamp).toDateString() === new Date().toDateString()).length;
  const pendingCount = patients.filter(p => p.status !== 'confirmed').length;

  return (
    <div className="min-h-screen p-6" style={{ backgroundColor: theme.bgPrimary }}>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold mb-1" style={{ color: theme.textPrimary }}>Patient Records</h1>
            <p className="text-sm" style={{ color: theme.textSecondary }}>
              Review and manage collected patient information
            </p>
          </div>
          <button
            onClick={handleSendReport}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
            style={{ backgroundColor: theme.accentPrimary, color: theme.textInverse }}
          >
            <Mail className="w-4 h-4" />
            Export Report
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="rounded-xl border p-4" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>{patients.length}</p>
            <p className="text-xs" style={{ color: theme.textMuted }}>Total Records</p>
          </div>
          <div className="rounded-xl border p-4" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>{todayCount}</p>
            <p className="text-xs" style={{ color: theme.textMuted }}>Today</p>
          </div>
          <div className="rounded-xl border p-4" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <p className="text-2xl font-semibold" style={{ color: pendingCount > 0 ? theme.warning : theme.textPrimary }}>{pendingCount}</p>
            <p className="text-xs" style={{ color: theme.textMuted }}>Pending Review</p>
          </div>
        </div>

        {/* Patient List */}
        {patients.length === 0 ? (
          <div className="text-center py-16 rounded-xl border" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <FileText className="mx-auto h-10 w-10 mb-4" style={{ color: theme.textMuted }} />
            <p style={{ color: theme.textSecondary }}>No patient records</p>
            <p className="text-sm mt-1" style={{ color: theme.textMuted }}>Records will appear here after voice or chat sessions</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {patients.map((patient) => (
              <div key={patient.id} className="rounded-xl border p-5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                      <span className="text-sm font-medium" style={{ color: theme.accentPrimary }}>
                        {patient.firstName?.[0]}{patient.lastName?.[0]}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium" style={{ color: theme.textPrimary }}>
                        {patient.firstName} {patient.lastName}
                      </p>
                      <p className="text-xs flex items-center gap-1" style={{ color: theme.textMuted }}>
                        <MapPin className="w-3 h-3" /> {patient.location}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded" style={{
                    backgroundColor: patient.status === 'confirmed' ? theme.successBg : theme.warningBg,
                    color: patient.status === 'confirmed' ? theme.success : theme.warning
                  }}>
                    {patient.status}
                  </span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2" style={{ color: theme.textSecondary }}>
                    <Mail className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                    <span className="truncate">{patient.email}</span>
                  </div>
                  <div className="flex items-center gap-2" style={{ color: theme.textSecondary }}>
                    <Phone className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                    <span>{patient.phoneNumber || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-2" style={{ color: theme.textSecondary }}>
                    <CheckCircle className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                    <span className="truncate">{patient.insuranceProvider}</span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t" style={{ borderColor: theme.border }}>
                  <p className="text-xs uppercase tracking-wide mb-1" style={{ color: theme.textMuted }}>Reason</p>
                  <p className="text-sm" style={{ color: theme.textPrimary }}>{patient.reasonForCall}</p>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs" style={{ color: theme.textMuted }}>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(patient.timestamp).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(patient.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
