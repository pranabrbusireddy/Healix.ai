import { useState } from 'react';
import { Mail, FileText, CheckCircle, User, MapPin, Lock, Phone, Calendar, Clock, Shield } from 'lucide-react';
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
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Simulate authentication delay
    await new Promise(resolve => setTimeout(resolve, 500));

    const staffPassword = import.meta.env.VITE_STAFF_PASSWORD;
    if (staffPassword && password === staffPassword) {
      setIsAuthenticated(true);
      setError(false);
    } else {
      setError(true);
    }
    setIsLoading(false);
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
      <div className="flex flex-col items-center justify-center min-h-[600px] px-4 animate-fade-in" style={{ backgroundColor: theme.bgPrimary }}>
        <div className="w-full max-w-md p-8 rounded-2xl border animate-scale-in" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
          <div className="flex justify-center mb-6">
            <div className="relative">
              <div className="p-4 rounded-2xl transition-transform duration-300 hover:scale-105" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                <Shield className="w-8 h-8" style={{ color: theme.accentPrimary }} />
              </div>
              <span
                className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 flex items-center justify-center"
                style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}
              >
                <Lock className="w-2.5 h-2.5" style={{ color: theme.textPrimaryMuted }} />
              </span>
            </div>
          </div>

          <h2 className="text-2xl font-semibold text-center mb-2" style={{ color: theme.textPrimary }}>
            Staff Portal
          </h2>
          <p className="text-center text-sm mb-6" style={{ color: theme.textPrimarySecondary }}>
            Authorized personnel only. Enter your credentials to continue.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(false); }}
                placeholder="Access Code"
                className="w-full p-3.5 pl-11 rounded-xl border focus:outline-none transition-all duration-300"
                style={{
                  backgroundColor: theme.bgInput,
                  borderColor: error ? theme.error : theme.border,
                  color: theme.textPrimary
                }}
              />
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: theme.textPrimaryMuted }} />
            </div>

            <div
              className={`overflow-hidden transition-all duration-300 ${error ? 'max-h-20 opacity-100' : 'max-h-0 opacity-0'}`}
            >
              <div className="text-xs text-center py-2 px-3 rounded-lg animate-slide-up" style={{ backgroundColor: theme.errorBg, color: theme.error }}>
                Invalid credentials. Please try again.
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || !password}
              className="w-full py-3.5 rounded-xl font-medium transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:hover:translate-y-0"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.textPrimaryInverse,
                boxShadow: password ? `0 4px 14px ${theme.accentPrimary}40` : 'none'
              }}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Authenticating...
                </span>
              ) : (
                'Sign In'
              )}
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
    <div className="min-h-screen p-6 animate-fade-in" style={{ backgroundColor: theme.bgPrimary }}>
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8 animate-slide-down">
          <div>
            <h1 className="text-2xl font-semibold mb-1" style={{ color: theme.textPrimary }}>Patient Records</h1>
            <p className="text-sm" style={{ color: theme.textPrimarySecondary }}>
              Review and manage collected patient information
            </p>
          </div>
          <button
            onClick={handleSendReport}
            className="group flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
            style={{
              backgroundColor: theme.accentPrimary,
              color: theme.textPrimaryInverse,
              boxShadow: `0 4px 14px ${theme.accentPrimary}40`
            }}
          >
            <Mail className="w-4 h-4 transition-transform duration-300 group-hover:scale-110" />
            Export Report
          </button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6 stagger-children">
          <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs uppercase tracking-wide" style={{ color: theme.textPrimaryMuted }}>Total Records</p>
              <FileText className="w-4 h-4" style={{ color: theme.accentPrimary }} />
            </div>
            <p className="text-3xl font-semibold" style={{ color: theme.textPrimary }}>{patients.length}</p>
          </div>
          <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs uppercase tracking-wide" style={{ color: theme.textPrimaryMuted }}>Today</p>
              <Calendar className="w-4 h-4" style={{ color: theme.info }} />
            </div>
            <p className="text-3xl font-semibold" style={{ color: theme.textPrimary }}>{todayCount}</p>
          </div>
          <div className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs uppercase tracking-wide" style={{ color: theme.textPrimaryMuted }}>Pending Review</p>
              <Clock className="w-4 h-4" style={{ color: pendingCount > 0 ? theme.warning : theme.success }} />
            </div>
            <p className="text-3xl font-semibold" style={{ color: pendingCount > 0 ? theme.warning : theme.textPrimary }}>{pendingCount}</p>
          </div>
        </div>

        {/* Patient List */}
        {patients.length === 0 ? (
          <div className="text-center py-16 rounded-xl border animate-fade-in" style={{ backgroundColor: theme.bgCard, borderColor: theme.border }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ backgroundColor: `${theme.textPrimaryMuted}10` }}>
              <FileText className="h-8 w-8" style={{ color: theme.textPrimaryMuted }} />
            </div>
            <p className="font-medium" style={{ color: theme.textPrimarySecondary }}>No patient records</p>
            <p className="text-sm mt-1" style={{ color: theme.textPrimaryMuted }}>Records will appear here after voice or chat sessions</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {patients.map((patient, idx) => (
              <div
                key={patient.id}
                className="rounded-xl border p-5 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-1 animate-slide-up"
                style={{
                  backgroundColor: theme.bgCard,
                  borderColor: theme.border,
                  animationDelay: `${Math.min(idx * 50, 300)}ms`
                }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-105" style={{ backgroundColor: `${theme.accentPrimary}15` }}>
                      <span className="text-sm font-semibold" style={{ color: theme.accentPrimary }}>
                        {patient.firstName?.[0]}{patient.lastName?.[0]}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium" style={{ color: theme.textPrimary }}>
                        {patient.firstName} {patient.lastName}
                      </p>
                      <p className="text-xs flex items-center gap-1" style={{ color: theme.textPrimaryMuted }}>
                        <MapPin className="w-3 h-3" /> {patient.location}
                      </p>
                    </div>
                  </div>
                  <span
                    className="text-xs px-2.5 py-1 rounded-lg font-medium transition-all duration-300"
                    style={{
                      backgroundColor: patient.status === 'confirmed' ? theme.successBg : theme.warningBg,
                      color: patient.status === 'confirmed' ? theme.success : theme.warning
                    }}
                  >
                    {patient.status}
                  </span>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center gap-2 p-2 rounded-lg transition-all duration-200 hover:scale-[1.01]" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                    <Mail className="w-3.5 h-3.5 flex-shrink-0" style={{ color: theme.textPrimaryMuted }} />
                    <span className="truncate" style={{ color: theme.textPrimarySecondary }}>{patient.email || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg transition-all duration-200 hover:scale-[1.01]" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                    <Phone className="w-3.5 h-3.5 flex-shrink-0" style={{ color: theme.textPrimaryMuted }} />
                    <span style={{ color: theme.textPrimarySecondary }}>{patient.phoneNumber || 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-2 p-2 rounded-lg transition-all duration-200 hover:scale-[1.01]" style={{ backgroundColor: `${theme.textPrimary}03` }}>
                    <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" style={{ color: theme.textPrimaryMuted }} />
                    <span className="truncate" style={{ color: theme.textPrimarySecondary }}>{patient.insuranceProvider || 'N/A'}</span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t" style={{ borderColor: theme.border }}>
                  <p className="text-xs uppercase tracking-wide mb-1.5" style={{ color: theme.textPrimaryMuted }}>Reason</p>
                  <p className="text-sm" style={{ color: theme.textPrimary }}>{patient.reasonForCall || 'Not specified'}</p>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs" style={{ color: theme.textPrimaryMuted }}>
                  <span className="flex items-center gap-1.5 px-2 py-1 rounded-md" style={{ backgroundColor: `${theme.textPrimary}05` }}>
                    <Calendar className="w-3 h-3" />
                    {new Date(patient.timestamp).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1.5 px-2 py-1 rounded-md" style={{ backgroundColor: `${theme.textPrimary}05` }}>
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
