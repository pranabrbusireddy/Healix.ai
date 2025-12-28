import { Phone, MessageSquare, ShieldCheck, BarChart3, Sun, Moon, Coins } from 'lucide-react';
import { AppView } from '../types';
import { useTheme } from '../context/ThemeContext';

export default function NavBar({ currentView, setView }) {
  const { theme, themeName, toggleTheme } = useTheme();

  const navItemClass = (view) =>
    `flex items-center space-x-2 px-4 py-2 rounded-full transition-all duration-300 cursor-pointer ${currentView === view
      ? `bg-opacity-10 border`
      : 'hover:bg-opacity-5'
    }`;

  const navItemStyle = (view) => ({
    backgroundColor: currentView === view ? `${theme.accentPrimary}20` : 'transparent',
    color: currentView === view ? theme.accentPrimary : theme.textSecondary,
    borderColor: currentView === view ? `${theme.accentPrimary}40` : 'transparent'
  });

  return (
    <nav
      className="border-b backdrop-blur-md sticky top-0 z-50"
      style={{
        backgroundColor: `${theme.bgPrimary}E6`,
        borderColor: theme.border
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20">
          <div className="flex items-center">
            <div
              className="flex-shrink-0 flex items-center cursor-pointer group"
              onClick={() => setView(AppView.HOME)}
            >
              <span
                className="text-2xl font-semibold tracking-tight group-hover:scale-105 transition-transform"
                style={{ color: theme.textPrimary }}
              >
                Maya<span style={{ color: theme.accentPrimary }}>.</span>
              </span>
            </div>
            <div className="hidden md:ml-12 md:flex md:space-x-4">
              <button
                onClick={() => setView(AppView.VOICE_AGENT)}
                className={navItemClass(AppView.VOICE_AGENT)}
                style={navItemStyle(AppView.VOICE_AGENT)}
              >
                <Phone className="w-4 h-4" />
                <span className="font-medium">Voice Agent</span>
              </button>
              <button
                onClick={() => setView(AppView.CHAT_BOT)}
                className={navItemClass(AppView.CHAT_BOT)}
                style={navItemStyle(AppView.CHAT_BOT)}
              >
                <MessageSquare className="w-4 h-4" />
                <span className="font-medium">Chat Assistant</span>
              </button>
              <button
                onClick={() => setView(AppView.PRICING)}
                className={navItemClass(AppView.PRICING)}
                style={navItemStyle(AppView.PRICING)}
              >
                <span className="font-medium">Pricing</span>
              </button>
              <button
                onClick={() => setView(AppView.CREDITS)}
                className={navItemClass(AppView.CREDITS)}
                style={navItemStyle(AppView.CREDITS)}
              >
                <Coins className="w-4 h-4" />
                <span className="font-medium">Credits</span>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-full transition-all hover:scale-105"
              style={{
                backgroundColor: `${theme.textPrimary}10`,
                color: theme.textSecondary
              }}
              title={`Switch to ${themeName === 'dark' ? 'light' : 'dark'} mode`}
            >
              {themeName === 'dark' ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            <button
              onClick={() => setView(AppView.ADMIN_DASHBOARD)}
              className={navItemClass(AppView.ADMIN_DASHBOARD)}
              style={navItemStyle(AppView.ADMIN_DASHBOARD)}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="font-medium">Admin</span>
            </button>
            <button
              onClick={() => setView(AppView.STAFF_PORTAL)}
              className={navItemClass(AppView.STAFF_PORTAL)}
              style={navItemStyle(AppView.STAFF_PORTAL)}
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
