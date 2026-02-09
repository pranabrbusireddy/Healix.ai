import { Calendar, X } from 'lucide-react';

/**
 * Toast notification for calendar event creation
 * @param {Object} props
 * @param {string} props.link - Google Calendar event URL
 * @param {() => void} props.onClose - Callback when toast is dismissed
 * @param {Object} props.theme - Theme object with color values
 */
export default function CalendarLinkToast({ link, onClose, theme }) {
  return (
    <div
      className="fixed bottom-6 right-6 rounded-2xl p-5 max-w-sm z-50 border animate-notification-enter"
      style={{
        backgroundColor: theme.bgCard,
        borderColor: `${theme.accentPrimary}30`,
        boxShadow: `0 20px 40px -10px ${theme.accentPrimary}20, 0 8px 16px -8px rgba(0,0,0,0.2)`
      }}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-3 right-3 p-1 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95"
        style={{ color: theme.textPrimaryMuted, backgroundColor: `${theme.textPrimary}05` }}
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-4">
        <div className="relative">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-300 hover:scale-105"
            style={{ backgroundColor: `${theme.accentPrimary}15` }}
          >
            <Calendar className="w-6 h-6" style={{ color: theme.accentPrimary }} />
          </div>
          {/* Success indicator */}
          <span
            className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 flex items-center justify-center"
            style={{ backgroundColor: theme.success, borderColor: theme.bgCard }}
          >
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
            </svg>
          </span>
        </div>

        <div className="flex-1 pr-4">
          <p className="font-semibold mb-1" style={{ color: theme.textPrimary }}>Appointment Scheduled!</p>
          <p className="text-sm mb-4" style={{ color: theme.textPrimarySecondary }}>Add this event to your Google Calendar</p>

          <div className="flex gap-2">
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 px-4 py-2.5 font-medium rounded-xl text-sm text-center transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
              style={{
                backgroundColor: theme.accentPrimary,
                color: theme.textPrimaryInverse,
                boxShadow: `0 4px 12px ${theme.accentPrimary}40`
              }}
            >
              Add to Calendar
            </a>
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-300 hover:scale-105 active:scale-95"
              style={{
                backgroundColor: `${theme.textPrimary}08`,
                color: theme.textPrimarySecondary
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
