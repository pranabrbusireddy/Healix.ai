import { useState, useEffect } from 'react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { CreditProvider } from './context/CreditContext';
import NavBar from './components/NavBar';
import VoiceAgentLite from './components/VoiceAgentLite';
import ChatBot from './components/ChatBot';
import StaffPortal from './components/StaffPortal';
import AdminDashboard from './components/AdminDashboard';
import PricingPage from './components/PricingPage';
import CreditDashboard from './components/CreditDashboard';
import { AppView } from './types';
import { Mic, MessageSquare, Calendar, Clock, MapPin } from 'lucide-react';
import { PatientService } from './services/patientService';
import { GoogleCalendarService } from './services/googleCalendarService';
import './App.css';

function AppContent() {
  const { theme, themeName } = useTheme();
  const [currentView, setCurrentView] = useState(AppView.HOME);
  const [patients, setPatients] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [calendarLink, setCalendarLink] = useState(null);

  useEffect(() => {
    const fetchBackendData = async () => {
      setIsSyncing(true);
      try {
        const data = await PatientService.getAllPatients();
        setPatients(data);
      } catch (error) {
        console.error("Failed to sync with Firebase:", error);
      } finally {
        setIsSyncing(false);
      }
    };
    fetchBackendData();
  }, []);

  const handlePatientDataCollected = async (data) => {
    setPatients(prev => [data, ...prev]);

    // Save to Firebase
    try {
      await PatientService.createPatient(data);
      console.log("Synced to Firebase successfully");
    } catch (error) {
      console.error("Firebase sync failed", error);
    }

    // Create Google Calendar event
    try {
      const calendarResult = await GoogleCalendarService.createEvent(data);
      if (calendarResult.success) {
        setCalendarLink(calendarResult.calendarUrl);
        console.log("Google Calendar event created:", calendarResult.calendarUrl);
        setTimeout(() => setCalendarLink(null), 30000);
      }
    } catch (error) {
      console.error("Google Calendar sync failed", error);
    }
  };

  const renderContent = () => {
    switch (currentView) {
      case AppView.VOICE_AGENT:
        return (
          <div className="relative">
            <VoiceAgentLite onPatientDataCollected={handlePatientDataCollected} />
            {calendarLink && <CalendarLinkToast link={calendarLink} onClose={() => setCalendarLink(null)} theme={theme} />}
          </div>
        );
      case AppView.CHAT_BOT:
        return (
          <div className="relative">
            <ChatBot onPatientDataCollected={handlePatientDataCollected} />
            {calendarLink && <CalendarLinkToast link={calendarLink} onClose={() => setCalendarLink(null)} theme={theme} />}
          </div>
        );
      case AppView.STAFF_PORTAL:
        return <StaffPortal patients={patients} />;
      case AppView.ADMIN_DASHBOARD:
        return <AdminDashboard patients={patients} />;
      case AppView.PRICING:
        return <PricingPage />;
      case AppView.CREDITS:
        return <CreditDashboard />;
      case AppView.HOME:
      default:
        return (
          <div
            className="relative flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-4 overflow-hidden"
            style={{ backgroundColor: theme.bgPrimary }}
          >
            {/* Translucent Grid Background with Depth */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {/* Main grid layer */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, ${theme.textMuted} 1px, transparent 1px),
                    linear-gradient(to bottom, ${theme.textMuted} 1px, transparent 1px)
                  `,
                  backgroundSize: '80px 80px',
                  opacity: 0.35
                }}
              />

              {/* Secondary finer grid for depth */}
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `
                    linear-gradient(to right, ${theme.textMuted} 1px, transparent 1px),
                    linear-gradient(to bottom, ${theme.textMuted} 1px, transparent 1px)
                  `,
                  backgroundSize: '20px 20px',
                  opacity: 0.15
                }}
              />

              {/* Radial fade for depth effect */}
              <div
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(ellipse at center, transparent 0%, ${theme.bgPrimary}95 80%, ${theme.bgPrimary} 100%)`
                }}
              />

              {/* Accent glow overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(ellipse 1200px 600px at 50% 40%, ${theme.accentPrimary}12, transparent 70%)`
                }}
              />
            </div>

            <div className="relative z-10 max-w-3xl text-center">
              {/* Status indicator */}
              <div
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mb-8 text-xs font-medium tracking-wide uppercase"
                style={{
                  backgroundColor: `${theme.accentPrimary}10`,
                  color: theme.accentPrimary
                }}
              >
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: theme.accentPrimary }} />
                AI-Powered Patient Scheduling
              </div>

              {/* Main heading */}
              <h1
                className="text-3xl md:text-5xl font-semibold tracking-tight mb-4 leading-[1.1]"
                style={{ color: theme.textPrimary }}
              >
                Never Miss a
                <br />
                <span style={{ color: theme.accentPrimary }}>
                  Patient Call Again
                </span>
              </h1>

              <p
                className="text-sm mb-8 max-w-md mx-auto"
                style={{ color: theme.textMuted }}
              >
                AI voice & chat scheduling, 24/7
              </p>

              {/* Value propositions */}
              <div className="grid grid-cols-3 gap-4 mb-10 max-w-md mx-auto">
                <div className="text-center">
                  <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>24/7</p>
                  <p className="text-xs" style={{ color: theme.textMuted }}>Availability</p>
                </div>
                <div className="text-center border-x" style={{ borderColor: theme.border }}>
                  <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>30s</p>
                  <p className="text-xs" style={{ color: theme.textMuted }}>Avg Booking</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-semibold" style={{ color: theme.textPrimary }}>98%</p>
                  <p className="text-xs" style={{ color: theme.textMuted }}>Accuracy</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
                <button
                  onClick={() => setCurrentView(AppView.VOICE_AGENT)}
                  className="flex items-center gap-2 px-6 py-3 font-medium rounded-lg transition-all text-sm"
                  style={{
                    backgroundColor: theme.accentPrimary,
                    color: theme.textInverse
                  }}
                >
                  <Mic className="w-4 h-4" />
                  Voice Scheduling
                </button>

                <button
                  onClick={() => setCurrentView(AppView.CHAT_BOT)}
                  className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all text-sm border"
                  style={{
                    backgroundColor: 'transparent',
                    color: theme.textPrimary,
                    borderColor: theme.border
                  }}
                >
                  <MessageSquare className="w-4 h-4" />
                  Chat Scheduling
                </button>
              </div>

              {/* Features */}
              <div className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs" style={{ color: theme.textMuted }}>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3 h-3" style={{ color: theme.accentPrimary }} />
                  Calendar Integration
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3 h-3" style={{ color: theme.accentPrimary }} />
                  Multi-Location
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" style={{ color: theme.accentPrimary }} />
                  Real-Time Availability
                </span>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen transition-colors duration-300" style={{ backgroundColor: theme.bgPrimary, color: theme.textPrimary }}>
      {/* Animated background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div
          className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-[100px] animate-float"
          style={{ backgroundColor: `${theme.accentSecondary}08` }}
        />
        <div
          className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full blur-[100px] animate-float-delayed"
          style={{ backgroundColor: `${theme.accentPrimary}08` }}
        />
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        <NavBar currentView={currentView} setView={setCurrentView} />
        <main className="flex-grow">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

// Toast component for calendar link
function CalendarLinkToast({ link, onClose, theme }) {
  return (
    <div
      className="fixed bottom-6 right-6 rounded-2xl p-4 shadow-2xl max-w-sm animate-slide-up z-50 border"
      style={{
        backgroundColor: theme.bgCard,
        borderColor: `${theme.accentPrimary}40`,
        boxShadow: theme.shadowLg
      }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${theme.accentPrimary}20` }}
        >
          <Calendar className="w-5 h-5" style={{ color: theme.accentPrimary }} />
        </div>
        <div className="flex-1">
          <p className="font-semibold mb-1" style={{ color: theme.textPrimary }}>Appointment Scheduled!</p>
          <p className="text-sm mb-3" style={{ color: theme.textSecondary }}>Add to your Google Calendar</p>
          <div className="flex gap-2">
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 font-medium rounded-lg text-sm transition-colors"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.textInverse
              }}
            >
              Add to Calendar
            </a>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm transition-colors"
              style={{
                backgroundColor: `${theme.textPrimary}10`,
                color: theme.textPrimary
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Wrap with ThemeProvider and CreditProvider
function App() {
  return (
    <ThemeProvider>
      <CreditProvider>
        <AppContent />
      </CreditProvider>
    </ThemeProvider>
  );
}

export default App;
