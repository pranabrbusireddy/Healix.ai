import { useState } from 'react';
import { Phone, MessageSquare, ShieldCheck, BarChart3, Sun, Moon, Coins, Menu, X, Tag } from 'lucide-react';
import { AppView } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useCredits } from '../context/CreditContext';

export default function NavBar({ currentView, setView }) {
  const { theme, themeName, toggleTheme } = useTheme();
  const { account, loading } = useCredits();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { view: AppView.VOICE_AGENT, icon: Phone, label: 'Voice Agent' },
    { view: AppView.CHAT_BOT, icon: MessageSquare, label: 'Chat Assistant' },
    { view: AppView.PRICING, icon: Tag, label: 'Pricing' },
    { view: AppView.CREDITS, icon: Coins, label: 'Credits' },
  ];

  const rightNavItems = [
    { view: AppView.ADMIN_DASHBOARD, icon: BarChart3, label: 'Admin' },
    { view: AppView.STAFF_PORTAL, icon: ShieldCheck, label: 'Staff Portal' },
  ];

  const handleNavClick = (view) => {
    setView(view);
    setMobileMenuOpen(false);
  };

  return (
    <nav
      className="border-b backdrop-blur-md sticky top-0 z-50 transition-all duration-300"
      style={{
        backgroundColor: `${theme.bgPrimary}E6`,
        borderColor: theme.border
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo */}
          <div className="flex items-center">
            <button
              className="flex-shrink-0 flex items-center group"
              onClick={() => handleNavClick(AppView.HOME)}
            >
              <span
                className="text-2xl font-semibold tracking-tight transition-all duration-300 group-hover:scale-105"
                style={{ color: theme.textPrimary }}
              >
                Maya<span className="transition-colors duration-300" style={{ color: theme.accentPrimary }}>.</span>
              </span>
            </button>

            {/* Desktop Navigation */}
            <div className="hidden md:ml-10 md:flex md:items-center md:space-x-1">
              {navItems.map((item) => (
                <NavButton
                  key={item.view}
                  item={item}
                  isActive={currentView === item.view}
                  onClick={() => handleNavClick(item.view)}
                  theme={theme}
                />
              ))}
            </div>
          </div>

          {/* Right Side */}
          <div className="flex items-center gap-2">
            {/* Credit Indicator */}
            {!loading && account && (
              <button
                onClick={() => handleNavClick(AppView.CREDITS)}
                className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95"
                style={{
                  backgroundColor: `${theme.accentPrimary}15`,
                  color: theme.accentPrimary
                }}
                title="View your credits"
              >
                <Coins className="w-4 h-4" />
                <span className="text-sm font-medium">{account.credits}</span>
              </button>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="relative p-2.5 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95 overflow-hidden group"
              style={{
                backgroundColor: `${theme.textPrimary}08`,
                color: theme.textSecondary
              }}
              title={`Switch to ${themeName === 'dark' ? 'light' : 'dark'} mode`}
            >
              <div className="relative w-5 h-5">
                <Sun
                  className={`w-5 h-5 absolute inset-0 transition-all duration-300 ${
                    themeName === 'dark' ? 'rotate-0 opacity-100' : 'rotate-90 opacity-0'
                  }`}
                />
                <Moon
                  className={`w-5 h-5 absolute inset-0 transition-all duration-300 ${
                    themeName === 'light' ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0'
                  }`}
                />
              </div>
            </button>

            {/* Desktop Right Nav */}
            <div className="hidden md:flex md:items-center md:space-x-1">
              {rightNavItems.map((item) => (
                <NavButton
                  key={item.view}
                  item={item}
                  isActive={currentView === item.view}
                  onClick={() => handleNavClick(item.view)}
                  theme={theme}
                />
              ))}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2.5 rounded-xl transition-all duration-300 active:scale-95"
              style={{
                backgroundColor: `${theme.textPrimary}08`,
                color: theme.textSecondary
              }}
            >
              <div className="relative w-5 h-5">
                <Menu
                  className={`w-5 h-5 absolute inset-0 transition-all duration-300 ${
                    mobileMenuOpen ? 'rotate-90 opacity-0' : 'rotate-0 opacity-100'
                  }`}
                />
                <X
                  className={`w-5 h-5 absolute inset-0 transition-all duration-300 ${
                    mobileMenuOpen ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0'
                  }`}
                />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <div
        className={`md:hidden overflow-hidden transition-all duration-300 ease-out ${
          mobileMenuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
        }`}
        style={{ backgroundColor: theme.bgPrimary }}
      >
        <div className="px-4 py-3 space-y-1 border-t" style={{ borderColor: theme.border }}>
          {/* Mobile Credit Indicator */}
          {!loading && account && (
            <div
              className="flex items-center justify-between px-4 py-3 rounded-xl mb-2"
              style={{
                backgroundColor: `${theme.accentPrimary}15`,
                color: theme.accentPrimary
              }}
            >
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4" />
                <span className="text-sm font-medium">Credits</span>
              </div>
              <span className="text-lg font-semibold">{account.credits}</span>
            </div>
          )}

          {[...navItems, ...rightNavItems].map((item, index) => (
            <button
              key={item.view}
              onClick={() => handleNavClick(item.view)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 active:scale-[0.98]"
              style={{
                backgroundColor: currentView === item.view ? `${theme.accentPrimary}15` : 'transparent',
                color: currentView === item.view ? theme.accentPrimary : theme.textSecondary,
                animationDelay: `${index * 50}ms`
              }}
            >
              {item.icon && <item.icon className="w-4 h-4" />}
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}

function NavButton({ item, isActive, onClick, theme }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all duration-300 active:scale-[0.97]"
      style={{
        backgroundColor: isActive ? `${theme.accentPrimary}15` : isHovered ? `${theme.textPrimary}05` : 'transparent',
        color: isActive ? theme.accentPrimary : theme.textSecondary,
      }}
    >
      {/* Active indicator line */}
      <span
        className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 rounded-full transition-all duration-300"
        style={{
          width: isActive ? '60%' : '0%',
          backgroundColor: theme.accentPrimary
        }}
      />

      {item.icon && (
        <item.icon
          className="w-4 h-4 transition-transform duration-300"
          style={{ transform: isHovered ? 'scale(1.1)' : 'scale(1)' }}
        />
      )}
      <span>{item.label}</span>
    </button>
  );
}
