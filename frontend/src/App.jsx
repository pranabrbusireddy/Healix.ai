import { useState, useEffect } from 'react';
import NavBar from './components/NavBar';
import VoiceAgent from './components/VoiceAgent';
import ChatBot from './components/ChatBot';
import StaffPortal from './components/StaffPortal';
import { AppView } from './types';
import { Activity, Mic, MessageSquare, Loader2 } from 'lucide-react';
import { PatientService } from './services/patientService';
import './App.css';

// Background SVGs
const ToothIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M7 4c-2.5 0-4.5 2-4.5 4.5 0 1.5 1 3.5 2.5 6 1 1.5 0 4.5-1 6.5-.5 1 0 2 1 2h2c1 0 2-1 2-2v-2c0-1 1-2 2-2s2 1 2 2v2c0 1 1 2 2 2h2c1 0 1.5-1 1-2-1-2-2-5-1-6.5 1.5-2.5 2.5-4.5 2.5-6C19.5 6 17.5 4 15 4c-1.5 0-3 1-4 2.5C10 5 8.5 4 7 4z" />
  </svg>
);

const SparkleIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 0L14.59 9.41L24 12L14.59 14.59L12 24L9.41 14.59L0 12L9.41 9.41L12 0Z" />
  </svg>
);

function App() {
  const [currentView, setCurrentView] = useState(AppView.HOME);
  const [patients, setPatients] = useState([]);
  const [isSyncing, setIsSyncing] = useState(false);

  // Initial Data Fetch from Firebase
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

  // Handler to save data to Firebase
  const handlePatientDataCollected = async (data) => {
    // Optimistic UI update
    setPatients(prev => [data, ...prev]);
    
    // Background sync
    try {
        await PatientService.createPatient(data);
        console.log("Synced to Firebase successfully");
    } catch (error) {
        console.error("Firebase sync failed", error);
        // Rollback on failure could be implemented here
    }
  };

  const renderContent = () => {
    switch (currentView) {
      case AppView.VOICE_AGENT:
        return <VoiceAgent onPatientDataCollected={handlePatientDataCollected} />;
      case AppView.CHAT_BOT:
        return <ChatBot onPatientDataCollected={handlePatientDataCollected} />;
      case AppView.STAFF_PORTAL:
        return <StaffPortal patients={patients} />;
      case AppView.HOME:
      default:
        return (
          <div className="relative flex flex-col items-center justify-center min-h-[calc(100vh-80px)] px-4 overflow-hidden">
            <div className="relative z-10 max-w-4xl text-center">
                <div className="inline-flex items-center justify-center p-2 px-4 bg-white/5 border border-white/10 rounded-full mb-8 backdrop-blur-sm">
                    {isSyncing ? (
                         <Loader2 className="w-4 h-4 text-teal-400 mr-2 animate-spin" />
                    ) : (
                         <Activity className="w-4 h-4 text-teal-400 mr-2" />
                    )}
                    <span className="text-sm font-medium text-teal-100 tracking-wide">
                        {isSyncing ? "SYNCING DATABASE..." : "AI-POWERED DENTAL INTAKE"}
                    </span>
                </div>
                
                <h1 className="text-6xl md:text-7xl font-bold text-white tracking-tight mb-8 leading-[1.1]">
                    Dental AI <br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-200 to-blue-200">Assistant</span>
                </h1>
                
                <p className="text-xl text-slate-300 mb-12 max-w-2xl mx-auto font-light leading-relaxed">
                    The enterprise healthcare AI assistant that handles the whole conversation across voice, text, and chat.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
                    <button 
                        onClick={() => setCurrentView(AppView.VOICE_AGENT)}
                        className="group relative px-8 py-4 bg-white text-black rounded-full font-semibold shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:shadow-[0_0_30px_rgba(255,255,255,0.3)] transition-all hover:-translate-y-0.5 text-lg flex items-center justify-center min-w-[200px]"
                    >
                        <Mic className="w-5 h-5 mr-2 text-black" />
                        Meet Maya
                        <div className="absolute inset-0 rounded-full bg-white/20 animate-pulse group-hover:hidden"></div>
                    </button>
                    
                    <button 
                        onClick={() => setCurrentView(AppView.CHAT_BOT)}
                        className="px-8 py-4 bg-transparent text-white border border-white/20 rounded-full font-medium hover:bg-white/5 hover:border-white/40 transition-all text-lg flex items-center justify-center min-w-[200px]"
                    >
                        <MessageSquare className="w-5 h-5 mr-2" />
                        Start Chat
                    </button>
                </div>

                <div className="mt-20 flex justify-center gap-12 opacity-40 grayscale hover:grayscale-0 transition-all duration-500">
                     {/* Placeholder for trust logos if needed */}
                </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
        {/* GLOBAL LIVE BACKGROUND - ORAL HYGIENE THEME */}
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
            
            {/* Teeth - Floating */}
            <div className="absolute top-[10%] left-[10%] text-white/5 animate-float w-32 h-32 blur-[1px]">
                <ToothIcon className="w-full h-full" />
            </div>
            <div className="absolute bottom-[20%] right-[10%] text-teal-900/20 animate-float-delayed w-48 h-48 blur-[2px]">
                 <ToothIcon className="w-full h-full" />
            </div>
            <div className="absolute top-[40%] right-[25%] text-white/5 animate-float w-16 h-16 rotate-12">
                 <ToothIcon className="w-full h-full" />
            </div>

            {/* Sparkles - Cleanliness */}
            <div className="absolute top-[20%] right-[20%] text-teal-400/20 animate-pulse w-12 h-12">
                <SparkleIcon className="w-full h-full" />
            </div>
            <div className="absolute bottom-[30%] left-[20%] text-blue-400/10 animate-pulse w-8 h-8 delay-700">
                <SparkleIcon className="w-full h-full" />
            </div>
            <div className="absolute top-[15%] left-[40%] text-white/10 animate-float-delayed w-6 h-6">
                <SparkleIcon className="w-full h-full" />
            </div>

            {/* Bubbles - Freshness */}
            <div className="absolute bottom-[10%] left-[30%] bg-teal-500/10 rounded-full w-24 h-24 blur-xl animate-float"></div>
            <div className="absolute top-[5%] right-[40%] bg-blue-500/10 rounded-full w-32 h-32 blur-xl animate-float-delayed"></div>
            <div className="absolute top-[50%] left-[10%] border border-white/5 rounded-full w-12 h-12 animate-float opacity-30"></div>
             <div className="absolute bottom-[15%] right-[5%] border border-teal-500/10 rounded-full w-8 h-8 animate-float-delayed opacity-40"></div>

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

export default App;
