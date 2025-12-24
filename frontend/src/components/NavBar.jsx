import { Phone, MessageSquare, ShieldCheck, Activity } from 'lucide-react';
import { AppView } from '../types';

export default function NavBar({ currentView, setView }) {
  const navItemClass = (view) =>
    `flex items-center space-x-2 px-4 py-2 rounded-full transition-all duration-300 cursor-pointer ${
      currentView === view
        ? 'bg-white/10 text-white backdrop-blur-sm border border-white/20'
        : 'text-slate-300 hover:text-white hover:bg-white/5'
    }`;

  return (
    <nav className="border-b border-white/5 bg-black/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center cursor-pointer group" onClick={() => setView(AppView.HOME)}>
              <Activity className="h-8 w-8 text-teal-400 group-hover:scale-110 transition-transform duration-300" />
              <span className="ml-3 text-2xl font-bold tracking-tight text-white font-serif">MAYA AI</span>
            </div>
            <div className="hidden md:ml-12 md:flex md:space-x-6">
              <button
                onClick={() => setView(AppView.VOICE_AGENT)}
                className={navItemClass(AppView.VOICE_AGENT)}
              >
                <Phone className="w-4 h-4" />
                <span className="font-medium">Voice Agent</span>
              </button>
              <button
                onClick={() => setView(AppView.CHAT_BOT)}
                className={navItemClass(AppView.CHAT_BOT)}
              >
                <MessageSquare className="w-4 h-4" />
                <span className="font-medium">Chat Assistant</span>
              </button>
            </div>
          </div>
          <div className="flex items-center">
             <button
                onClick={() => setView(AppView.STAFF_PORTAL)}
                className={navItemClass(AppView.STAFF_PORTAL)}
              >
                <ShieldCheck className="w-4 h-4" />
                <span className="font-medium">Staff Portal</span>
              </button>
          </div>
        </div>
      </div>
    </nav>
  );
}

